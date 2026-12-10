import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { User } from '../src/modules/users/user.model.js';
import { Session } from '../src/modules/auth/session.model.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME?.trim();

if (!email || !password || password.length < 12 || password.length > 128) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12–128 characters). ADMIN_NAME is optional.');
  process.exit(1);
}

try {
  await connectDatabase();

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.findOneAndUpdate(
    { email },
    {
      $set: {
        passwordHash,
        role: 'Admin',
        active: true,
        ...(name ? { name } : {})
      },
      $setOnInsert: {
        name: name || 'MarketPulse Administrator',
        email
      }
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  const revoked = await Session.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  console.info(`Admin credentials updated for ${user.email}. Active sessions revoked: ${revoked.modifiedCount ?? 0}.`);
} catch (error) {
  console.error(`Admin password reset failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
