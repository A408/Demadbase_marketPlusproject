import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { User } from '../src/modules/users/user.model.js';
import { Session } from '../src/modules/auth/session.model.js';

const admin = {
  email: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
  password: process.env.ADMIN_PASSWORD,
  name: process.env.ADMIN_NAME?.trim() || 'MarketPulse Administrator',
  role: 'Admin'
};
const worker = {
  email: process.env.WORKER_EMAIL?.trim().toLowerCase(),
  password: process.env.WORKER_PASSWORD,
  name: process.env.WORKER_NAME?.trim() || 'MarketPulse Demo Worker',
  role: 'Sales Representative'
};

function validEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

if (!validEmail(admin.email) || !admin.password || admin.password.length < 12 || admin.password.length > 128) {
  console.error('Set a valid ADMIN_EMAIL and ADMIN_PASSWORD (12–128 characters). ADMIN_NAME is optional.');
  process.exit(1);
}

const hasWorkerConfig = Boolean(worker.email || worker.password);
if (hasWorkerConfig && (!validEmail(worker.email) || !worker.password || worker.password.length < 12 || worker.password.length > 128)) {
  console.error('When configuring a worker, set a valid WORKER_EMAIL and WORKER_PASSWORD (12–128 characters).');
  process.exit(1);
}
if (hasWorkerConfig && worker.email === admin.email) {
  console.error('ADMIN_EMAIL and WORKER_EMAIL must be different.');
  process.exit(1);
}

async function upsertAccount(account) {
  const passwordHash = await bcrypt.hash(account.password, 12);
  const user = await User.findOneAndUpdate(
    { email: account.email },
    {
      $set: {
        passwordHash,
        role: account.role,
        active: true
      },
      $setOnInsert: {
        name: account.name,
        email: account.email
      }
    },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  const revoked = await Session.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  return { email: user.email, role: user.role, revokedSessions: revoked.modifiedCount ?? 0 };
}

try {
  await connectDatabase();
  const adminResult = await upsertAccount(admin);
  console.info(`Admin account secured: ${adminResult.email}; active sessions revoked: ${adminResult.revokedSessions}.`);

  if (hasWorkerConfig) {
    const workerResult = await upsertAccount(worker);
    console.info(`Worker account secured: ${workerResult.email}; role: ${workerResult.role}; active sessions revoked: ${workerResult.revokedSessions}.`);
  }
} catch (error) {
  console.error(`Account reset failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
