const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const processes = [
  { name: 'server', color: '\x1b[35m', args: ['--prefix', 'server', 'run', 'dev'] },
  { name: 'client', color: '\x1b[36m', args: ['--prefix', 'client', 'run', 'dev'] },
];

const reset = '\x1b[0m';
const children = [];

const pipeWithPrefix = (stream, prefix, target) => {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (line.trim().length > 0) {
        target.write(`${prefix} ${line}\n`);
      }
    }
  });
  stream.on('end', () => {
    if (buffer.trim().length > 0) {
      target.write(`${prefix} ${buffer}\n`);
    }
  });
};

let shuttingDown = false;
const shutdown = (exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(exitCode), 400);
};

console.log('\x1b[1mStarting SprintDesk (API + Frontend)...\x1b[0m');
console.log('  Backend API : http://localhost:5001/api/health');
console.log('  Frontend App: http://localhost:5173\n');

for (const proc of processes) {
  const child = spawn(npmCmd, proc.args, {
    cwd: rootDir,
    env: process.env,
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  const prefix = `${proc.color}[${proc.name}]${reset}`;
  pipeWithPrefix(child.stdout, prefix, process.stdout);
  pipeWithPrefix(child.stderr, prefix, process.stderr);

  child.on('exit', (code) => {
    if (!shuttingDown && code !== 0) {
      console.error(`${prefix} exited with code ${code}`);
      shutdown(code || 1);
    }
  });

  children.push(child);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
