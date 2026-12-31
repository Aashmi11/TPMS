import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const open = process.argv.includes('--open') ? ['--open'] : [];
const children = [
  ['backend', ['src/index.js']],
  ['frontend', ['node_modules/vite/bin/vite.js', ...open]],
].map(([dir, args]) => {
  const child = spawn(process.execPath, args, { cwd: root + dir, stdio: 'inherit' });
  child.on('exit', (code) => stop(code ?? 0));
  return child;
});

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  children.forEach((child) => child.kill());
  process.exitCode = code;
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
