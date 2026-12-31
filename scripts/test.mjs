// Tests every API endpoint with curl. Everything it creates is deleted at the end.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = `${process.env.TEST_URL || 'http://localhost:5000'}/api`;
const dir = mkdtempSync(path.join(tmpdir(), 'tpms-'));
const file = (name, data) => {
  writeFileSync(path.join(dir, name), data);
  return path.join(dir, name).replaceAll('\\', '/');
};
const pdf = file('resume.pdf', '%PDF-1.4\n%%EOF');
const png = file('picture.png', Buffer.from('89504e470d0a1a0a', 'hex'));
const fake = file('fake.pdf', '<script>alert(1)</script>');

function curl(method, url, { token, body, form } = {}) {
  const args = ['-s', '--max-time', '90', '-X', method, '-w', '\n%{http_code}', API + url];
  if (token) args.push('-H', `Authorization: Bearer ${token}`);
  if (form) args.push('-F', form);
  if (body) args.push('-H', 'Content-Type: application/json', '--data-binary', '@-');
  let out;
  try {
    out = execFileSync('curl', args, { input: body ? JSON.stringify(body) : '', encoding: 'utf8' });
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('curl was not found');
    return { status: 0 };
  }
  const cut = out.lastIndexOf('\n');
  let data = out.slice(0, cut);
  try { data = JSON.parse(data); } catch { /* not JSON */ }
  return { status: Number(out.slice(cut + 1)), data };
}

let passed = 0, failed = 0;
function check(name, ok, detail = '') {
  ok ? passed++ : failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
}
function call(expected, method, url, options, note = '') {
  const res = curl(method, url, options);
  check(`${expected} ${method} ${url.replace(/[0-9a-f]{24}/g, ':id')} ${note}`, res.status === expected, `got ${res.status} ${JSON.stringify(res.data)}`);
  return res.data;
}

let server;
const undo = [];
try {
  if (!process.env.TEST_URL && curl('GET', '/health').status === 0) {
    server = spawn(process.execPath, ['src/index.js'], { cwd: fileURLToPath(new URL('../backend', import.meta.url)), stdio: 'inherit' });
    for (let i = 0; i < 60 && server.exitCode === null && curl('GET', '/health').status !== 200; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  const health = call(200, 'GET', '/health');
  if (health?.database !== 'connected') throw new Error('The backend is not connected to MongoDB, so nothing else was tested.');

  const login = (email, password = 'TpmsDemo@123') => call(200, 'POST', '/auth/login', { body: { email, password } }, email)?.token;
  const admin = login('admin@tpms.test', process.env.ADMIN_PASSWORD), student = login('student@tpms.test'), company = login('company@tpms.test');
  const before = call(200, 'GET', '/stats', { token: admin });
  const wanted = { students: 9, recruiters: 3, admins: 1, companies: 3, jobs: 9, applications: 16, placements: 4 };
  check('seed data is present', Object.entries(wanted).every(([key, n]) => before[key] >= n), JSON.stringify(before));
  console.log(`      ${JSON.stringify(before)}`);

  // Authentication and roles
  call(401, 'POST', '/auth/login', { body: { email: 'admin@tpms.test', password: 'wrong' } }, 'wrong password');
  call(400, 'POST', '/auth/login', { body: { email: { $ne: null }, password: 'x' } }, 'query injection');
  call(401, 'GET', '/users/me/profile', {}, 'no token');
  call(401, 'GET', '/users/me/profile', { token: 'bad' }, 'bad token');
  call(403, 'GET', '/users', { token: student }, 'student');
  call(403, 'GET', '/stats', { token: company }, 'recruiter');
  call(403, 'POST', '/jobs', { token: student, body: { title: 'x' } }, 'student');
  call(403, 'POST', '/auth/register', { body: { name: 'x', email: 'x@curl.test', password: 'Password1', role: 'admin' } }, 'as admin');
  call(400, 'POST', '/auth/register', { body: { name: 'x', email: 'x@curl.test', password: 'short' } }, 'short password');

  // Temporary student and recruiter
  const id = Date.now(), pass = 'CurlTest@123';
  const people = { student: `s${id}@curl.test`, company: `c${id}@curl.test` };
  for (const [role, email] of Object.entries(people)) {
    call(201, 'POST', '/auth/register', { body: { name: `Curl ${role} ${id}`, email, password: pass, role } }, role);
    const user = curl('GET', '/users', { token: admin }).data.find((item) => item.email === email);
    if (user.company) undo.push(`/companies/${user.company}`);
    undo.push(`/users/${user._id}`);
    people[role] = { token: login(email, pass), id: user._id, company: user.company };
  }
  call(409, 'POST', '/auth/register', { body: { name: 'x', email: `s${id}@curl.test`, password: pass } }, 'duplicate');
  const s = people.student, c = people.company;

  // Profile and uploads
  call(200, 'PUT', '/users/me/profile', { token: s.token, body: { cgpa: 8, branch: 'CSE', role: 'admin' } });
  const me = call(200, 'GET', '/users/me/profile', { token: s.token });
  check('profile saved, role unchanged, password hidden', me.cgpa === 8 && me.role === 'student' && !me.password);
  call(400, 'PUT', '/users/me/profile', { token: s.token, body: { cgpa: 99 } }, 'invalid CGPA');
  call(400, 'POST', '/users/me/profile/resume', { token: s.token, form: `resume=@${fake}` }, 'not a PDF');
  const resume = call(200, 'POST', '/users/me/profile/resume', { token: s.token, form: `resume=@${pdf}` }).resumeUrl;
  const picture = call(200, 'POST', '/users/me/profile/picture', { token: s.token, form: `picture=@${png}` }).profilePicUrl;
  for (const url of [resume, picture]) check(`200 GET uploaded ${url.split('/')[3]}`, curl('GET', url.replace('/api', '')).status === 200);

  // Users and companies
  call(200, 'GET', `/users/${s.id}`, { token: admin });
  call(403, 'GET', `/users/${s.id}`, { token: student }, 'another student');
  call(200, 'PUT', `/users/${s.id}`, { token: admin, body: { phone: '123' } });
  call(200, 'GET', '/companies', { token: student });
  call(200, 'GET', `/companies/${c.company}`, { token: student });
  const extra = call(201, 'POST', '/companies', { token: admin, body: { name: `Curl extra ${id}` } });
  call(200, 'PUT', `/companies/${extra._id}`, { token: admin, body: { location: 'Pune' } });
  call(403, 'PUT', `/companies/${extra._id}`, { token: company, body: { location: 'x' } }, 'another company');
  call(200, 'DELETE', `/companies/${extra._id}`, { token: admin });

  // Jobs, applications and shortlisting
  const job = call(201, 'POST', '/jobs', { token: c.token, body: { title: 'Curl job', cgpaCriteria: 7 } });
  undo.push(`/jobs/${job._id}`);
  call(200, 'GET', '/jobs', { token: student });
  call(200, 'GET', `/jobs/${job._id}`, { token: student });
  call(200, 'PUT', `/jobs/${job._id}`, { token: c.token, body: { location: 'Remote' } });
  call(403, 'PUT', `/jobs/${job._id}`, { token: company, body: { title: 'x' } }, 'another recruiter');
  const application = call(201, 'POST', `/applications/jobs/${job._id}/apply`, { token: s.token });
  call(409, 'POST', `/applications/jobs/${job._id}/apply`, { token: s.token }, 'twice');
  call(200, 'GET', '/applications', { token: admin });
  check('recruiter sees the applicant', call(200, 'GET', '/applications/company', { token: c.token }).length === 1);
  const status = `/applications/${application._id}/status`;
  call(403, 'PUT', status, { token: company, body: { status: 'rejected' } }, 'another recruiter');
  call(400, 'PUT', status, { token: c.token, body: { status: 'nonsense' } }, 'invalid status');
  call(200, 'PUT', status, { token: c.token, body: { status: 'shortlisted', remarks: 'Good' } });
  check('student sees shortlisted', call(200, 'GET', '/applications/me', { token: s.token })[0].status === 'shortlisted');

  // Placements
  const placement = call(201, 'POST', '/placements', { token: admin, body: { student: s.id, company: c.company, role: 'Curl role', salary: 1 } });
  undo.push(`/placements/${placement._id}`);
  call(200, 'PUT', `/placements/${placement._id}`, { token: admin, body: { status: 'accepted' } });
  call(403, 'POST', '/placements', { token: company, body: {} }, 'recruiter');
  check('unknown API path is a JSON 404', call(404, 'GET', '/nope').error === 'Not found');
  check('student sees only own placement', call(200, 'GET', '/placements', { token: s.token }).length === 1);
  call(200, 'GET', `/placements/${placement._id}`, { token: s.token });
  call(404, 'GET', `/placements/${placement._id}`, { token: student }, 'another student');
  call(409, 'DELETE', `/companies/${c.company}`, { token: admin }, 'still has jobs');

  while (undo.length) call(200, 'DELETE', undo.pop(), { token: admin });
  const after = curl('GET', '/stats', { token: admin }).data;
  check('test records removed', JSON.stringify(after) === JSON.stringify(before), JSON.stringify(after));
} catch (error) {
  check('test run completed', false, error.message);
  if (undo.length) console.log(`Not cleaned up: ${undo.join(' ')}`);
} finally {
  server?.kill();
  rmSync(dir, { recursive: true, force: true });
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
