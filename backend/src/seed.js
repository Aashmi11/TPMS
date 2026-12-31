const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Company = require('../models/Company');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Placement = require('../models/Placement');

const COMPANIES = [
  ['Nimbus Software', 'Bengaluru', 'Information Technology'],
  ['Vertex Analytics', 'Hyderabad', 'Data and Analytics'],
  ['Orbit Engineering', 'Pune', 'Engineering'],
];
const RECRUITERS = [['Riya Kapoor', 'company'], ['Arjun Rao', 'recruiter2'], ['Neha Joshi', 'recruiter3']];
const STUDENTS = [
  ['Aarav Sharma', 'student', 'CSE', 8.7], ['Diya Patel', 'student2', 'CSE', 9.1],
  ['Kabir Singh', 'student3', 'IT', 7.8], ['Ananya Iyer', 'student4', 'ECE', 8.4],
  ['Rohan Gupta', 'student5', 'ME', 7.4], ['Ishita Verma', 'student6', 'CSE', 8.9],
  ['Vivaan Reddy', 'student7', 'EE', 7.9], ['Meera Nair', 'student8', 'IT', 8.2],
  ['Aditya Das', 'student9', 'CE', 7.6],
];
const JOBS = [ // company, title, salary, minimum CGPA, skills
  [0, 'Frontend Developer', '8 LPA', 7, ['React', 'JavaScript']],
  [0, 'Backend Developer', '9 LPA', 7, ['Node.js', 'MongoDB']],
  [0, 'QA Engineer', '6 LPA', 6.5, ['Testing', 'Selenium']],
  [1, 'Data Analyst', '7 LPA', 7, ['SQL', 'Python']],
  [1, 'Machine Learning Engineer', '12 LPA', 8, ['Python', 'TensorFlow']],
  [1, 'Business Analyst', '7 LPA', 6.5, ['Excel', 'SQL']],
  [2, 'Graduate Engineer Trainee', '6 LPA', 6.5, ['AutoCAD', 'MATLAB']],
  [2, 'Embedded Systems Engineer', '8 LPA', 7, ['C', 'RTOS']],
  [2, 'Site Engineer', '5 LPA', 6, ['Project planning']],
];
const APPLICATIONS = [ // student, job, status
  [0, 0, 'shortlisted'], [0, 3, 'applied'], [1, 1, 'offered'], [1, 4, 'interview'],
  [2, 0, 'applied'], [2, 2, 'rejected'], [3, 7, 'offered'], [3, 3, 'applied'],
  [4, 6, 'offered'], [4, 8, 'applied'], [5, 4, 'offered'], [5, 1, 'interview'],
  [6, 7, 'shortlisted'], [7, 2, 'applied'], [7, 5, 'interview'], [8, 8, 'shortlisted'],
];
const PLACEMENTS = [ // student, job, salary, status
  [1, 1, 900000, 'accepted'], [3, 7, 800000, 'accepted'], [4, 6, 600000, 'offered'], [5, 4, 1200000, 'accepted'],
];

// Adds a record only if nothing matches the filter, so an interrupted seed can be run again.
const ensure = (Model, filter, data) => Model.findOneAndUpdate(
  filter, { $setOnInsert: data }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
);

async function seed() {
  await Promise.all([User, Application].map((Model) => Model.init())); // unique indexes first
  const markers = mongoose.connection.collection('seedmarkers');
  if (await markers.findOne({ _id: 'demo-v1' })) return console.log('Demo data already seeded.');

  const password = await bcrypt.hash('TpmsDemo@123', 10);
  const account = async (name, login, role, data = {}) => {
    const email = `${login}@tpms.test`;
    await ensure(User, { email }, { name, password, role, ...data });
    // An account left by an earlier attempt gets the documented password and role.
    return User.findOneAndUpdate({ email }, { password, role, ...(data.company && { company: data.company }) }, { returnDocument: 'after' });
  };

  await account('TPMS Administrator', 'admin', 'admin');
  const companies = [], recruiters = [], students = [], jobs = [];
  for (const [name, location, industry] of COMPANIES) {
    companies.push(await ensure(Company, { name }, {
      location, industry, contactEmail: `hr@${name.split(' ')[0].toLowerCase()}.test`, description: `${industry} company hiring graduates.`,
    }));
  }
  for (const [i, [name, login]] of RECRUITERS.entries()) {
    recruiters.push(await account(name, login, 'company', { company: companies[i]._id }));
  }
  for (const [i, [name, login, branch, cgpa]] of STUDENTS.entries()) {
    students.push(await account(name, login, 'student', {
      branch, cgpa, course: 'B.Tech', year: 2027, phone: `900000000${i + 1}`, skills: ['Communication', 'Problem solving'],
    }));
  }
  const deadline = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000);
  for (const [c, title, salary, cgpaCriteria, skillsRequired] of JOBS) {
    jobs.push(await ensure(Job, { title, company: companies[c]._id }, {
      salary, cgpaCriteria, skillsRequired, deadline, location: COMPANIES[c][1], postedBy: recruiters[c]._id,
      description: `${title} role at ${COMPANIES[c][0]} for graduating students.`,
    }));
  }
  for (const [s, j, status] of APPLICATIONS) {
    await ensure(Application, { student: students[s]._id, job: jobs[j]._id }, { status });
  }
  for (const [s, j, salary, status] of PLACEMENTS) {
    await ensure(Placement, { student: students[s]._id, company: jobs[j].company, role: jobs[j].title }, { salary, status });
  }
  await markers.insertOne({ _id: 'demo-v1', at: new Date() });
  console.log(`Seeded ${students.length} students, ${recruiters.length} recruiters, 1 admin, ${companies.length} companies, `
    + `${jobs.length} jobs, ${APPLICATIONS.length} applications, ${PLACEMENTS.length} placements.`);
}

// Hosted copies set ADMIN_PASSWORD, so the admin never has the shared demo password online.
async function setAdminPassword() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return;
  const admin = await User.findOne({ email: 'admin@tpms.test' });
  if (!admin || await bcrypt.compare(password, admin.password)) return;
  admin.password = await bcrypt.hash(password, 10);
  await admin.save();
  console.log('Admin password set from ADMIN_PASSWORD.');
}

module.exports = { seed, setAdminPassword };

if (require.main === module) {
  require('./db')().then(seed).then(() => mongoose.disconnect()).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
