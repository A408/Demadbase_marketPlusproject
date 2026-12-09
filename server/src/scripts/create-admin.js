import bcrypt from 'bcryptjs';
import { connectDatabase } from '../config/database.js';
import { User } from '../modules/users/user.model.js';
import { USER_ROLES } from '../modules/users/user.model.js';

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  console.error('Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters).');
  process.exit(1);
}
try {
  await connectDatabase();
  const email = ADMIN_EMAIL.toLowerCase().trim();
  if (await User.exists({ email })) throw new Error('An account with ADMIN_EMAIL already exists.');
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  const admin = await User.create({ name: ADMIN_NAME, email, passwordHash, role: USER_ROLES[0] });
  console.info(`Admin account created: ${admin.email}`);
  await (await import('mongoose')).default.disconnect();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
