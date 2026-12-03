import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../src/config/env.js';
import { User } from '../src/models/User.js';
if (
  !process.env.ADMIN_EMAIL ||
  !process.env.ADMIN_PASSWORD ||
  process.env.ADMIN_PASSWORD.length < 12
)
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters)');
await mongoose.connect(config.mongo);
await User.updateOne(
  { email: process.env.ADMIN_EMAIL.toLowerCase() },
  {
    $setOnInsert: {
      name: 'Administrator',
      role: 'Admin',
      isActive: true,
      passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
    },
  },
  { upsert: true },
);
await mongoose.disconnect();
console.log('Administrator seeded without changing existing accounts');
