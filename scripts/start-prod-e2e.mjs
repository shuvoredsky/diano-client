import { spawnSync, spawn } from 'node:child_process';

const port = process.env.PROD_APP_PORT ?? '3006';
const nextBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';

const build = spawnSync(nextBin, ['next', 'build'], {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32',
});

if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

const server = spawn(nextBin, ['next', 'start', '-p', port, '-H', '127.0.0.1'], {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32',
});

process.on('SIGTERM', () => server.kill('SIGTERM'));
process.on('SIGINT', () => server.kill('SIGINT'));
server.on('exit', (code) => process.exit(code ?? 0));
