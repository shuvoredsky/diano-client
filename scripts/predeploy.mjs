import { spawnSync } from 'node:child_process';

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const steps = [
  ['run', 'typecheck'],
  ['run', 'lint'],
  ['test'],
  ['run', 'check:contrast'],
  ['run', 'build'],
  ['run', 'check:budget'],
];

for (const args of steps) {
  console.log(`\n[predeploy] Running: npm ${args.join(' ')}`);
  const res = spawnSync(npmCmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    console.error(`[predeploy] FAILED at: npm ${args.join(' ')}`);
    process.exit(res.status ?? 1);
  }
}

console.log('\n[predeploy] ALL PRE-DEPLOY GATES PASSED.');
