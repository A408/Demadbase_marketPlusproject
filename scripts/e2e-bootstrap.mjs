import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../backend/src/config/database.js';
import { User, USER_ROLES } from '../backend/src/modules/users/user.model.js';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/marketpulse_e2e';
const databaseName = new URL(uri).pathname.replace(/^\/+/, '').split('?')[0];
if (databaseName !== 'marketpulse_e2e') {
  throw new Error('E2E bootstrap is restricted to the marketpulse_e2e database.');
}

const name = process.env.ADMIN_NAME || 'MarketPulse E2E Admin';
const email = (process.env.ADMIN_EMAIL || 'e2e-admin@marketpulse.test').toLowerCase().trim();
const password = process.env.ADMIN_PASSWORD || 'E2E-Admin-Password-2026!';
if (password.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters.');

try {
  process.env.MONGODB_URI = uri;
  await connectDatabase();
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email });
  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = USER_ROLES[0];
    existing.active = true;
    await existing.save();
    console.info('E2E administrator refreshed.');
  } else {
    await User.create({ name, email, passwordHash, role: USER_ROLES[0] });
    console.info('E2E administrator created.');
  }
} finally {
  await mongoose.disconnect();
}
