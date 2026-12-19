import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import User from '../models/User.model.js';

/**
 * Idempotent superadmin bootstrap: `npm run seed:superadmin`
 * Creates the account from SEED_SUPERADMIN_* env vars on first run; on
 * subsequent runs it only re-asserts the role/unblocked flag and never
 * overwrites the existing password.
 */
async function seedSuperadmin() {
  const { SEED_SUPERADMIN_NAME, SEED_SUPERADMIN_EMAIL, SEED_SUPERADMIN_PASSWORD } = env;
  if (!SEED_SUPERADMIN_NAME || !SEED_SUPERADMIN_EMAIL || !SEED_SUPERADMIN_PASSWORD) {
    throw new Error(
      'SEED_SUPERADMIN_NAME, SEED_SUPERADMIN_EMAIL and SEED_SUPERADMIN_PASSWORD must be set in server/.env',
    );
  }
  if (SEED_SUPERADMIN_PASSWORD.startsWith('change-me')) {
    throw new Error('SEED_SUPERADMIN_PASSWORD still has the template placeholder — set a real password');
  }

  await connectDB();
  const email = SEED_SUPERADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email });

  if (existing) {
    await User.updateOne(
      { _id: existing._id },
      { $set: { role: 'superadmin', isBlocked: false } },
    );
    console.log(`Superadmin already exists (${email}) — role/unblocked flag re-asserted.`);
    return;
  }

  await User.create({
    name: SEED_SUPERADMIN_NAME,
    email,
    password: SEED_SUPERADMIN_PASSWORD,
    role: 'superadmin',
  });
  console.log(`Superadmin created (${email}). Change the password after first login.`);
}

seedSuperadmin()
  .then(async () => {
    await disconnectDB();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('Seed failed:', err);
    await disconnectDB().catch(() => {});
    process.exit(1);
  });
