import { spawnSync } from 'node:child_process';

const isWindows = process.platform === 'win32';
const npm = isWindows ? 'npm.cmd' : 'npm';
const npx = isWindows ? 'npx.cmd' : 'npx';
const env = {
  ...process.env,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/marketpulse_e2e',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'local-e2e-only-secret-change-before-production-123456789',
  ADMIN_NAME: process.env.ADMIN_NAME || 'MarketPulse E2E Admin',
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'e2e-admin@marketpulse.test',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'E2E-Admin-Password-2026!',
  WORKER_NAME: process.env.WORKER_NAME || 'MarketPulse E2E Worker',
  WORKER_EMAIL: process.env.WORKER_EMAIL || 'e2e-worker@marketpulse.test',
  WORKER_PASSWORD: process.env.WORKER_PASSWORD || 'E2E-Worker-Password-2026!'
};

function run(command, args) {
  const result = spawnSync(command, args, {
    env,
    stdio: 'inherit',
    shell: isWindows
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(process.execPath, ['scripts/e2e-bootstrap.mjs']);
run(npx, ['playwright', 'install', 'chromium']);
run(npx, ['playwright', 'test']);
