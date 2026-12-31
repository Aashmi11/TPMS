import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const run = (command, cwd) => execSync(command, { cwd, stdio: 'inherit' });

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 19) || (major === 22 && minor < 12)) {
  console.error(`Node ${process.versions.node} is too old. Install the current LTS from https://nodejs.org`);
  process.exit(1);
}

if (existsSync('backend/.env')) {
  console.log('backend/.env already exists, keeping it.');
} else {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const uri = (await rl.question('Paste your MONGO_URI and press Enter: ')).trim().replace(/^MONGO_URI=/, '');
  rl.close();
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
    console.error('That is not a MongoDB connection string. Nothing was written.');
    process.exit(1);
  }
  writeFileSync('backend/.env', [
    `MONGO_URI=${uri}`,
    `JWT_SECRET=${randomBytes(48).toString('hex')}`,
    'PORT=5000',
    'DEMO_SEED=true',
    'UPLOAD_STORAGE=local',
    '',
  ].join('\n'), { mode: 0o600 });
  console.log('Created backend/.env with a new random JWT_SECRET.');
}
if (!existsSync('frontend/.env')) writeFileSync('frontend/.env', 'VITE_API_URL=/api\n');

run('npm install --no-fund --no-audit', 'backend');
run('npm install --no-fund --no-audit', 'frontend');
try {
  run('node src/seed.js', 'backend');
} catch {
  process.exit(1); // seed.js has already printed the reason
}
console.log('\nSetup finished. Run: npm start');
