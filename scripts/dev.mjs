import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const pyCmd = process.env.PYTHON || (isWin ? 'python' : 'python3');
const apiPort = process.env.LOCAL_API_PORT || '8787';

const server = spawn(
  pyCmd,
  ['-m', 'uvicorn', 'backend.app:app', '--host', '127.0.0.1', '--port', apiPort, '--reload'],
  { stdio: 'inherit' }
);

const client = spawn(npmCmd, ['run', 'dev:client'], {
  stdio: 'inherit',
  shell: isWin,
});

const shutdown = () => {
  server.kill('SIGTERM');
  client.kill('SIGTERM');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('exit', (code) => {
  if (code && code !== 0) {
    client.kill('SIGTERM');
    process.exit(code);
  }
});

client.on('exit', (code) => {
  server.kill('SIGTERM');
  process.exit(code ?? 0);
});
