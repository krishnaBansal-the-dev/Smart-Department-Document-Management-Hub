import mongoose from 'mongoose';
const { Schema } = mongoose;
const schema = (fields) => new Schema(fields, { timestamps: true, strict: true });
export const User = mongoose.model(
  'User',
  schema({
    name: String,
    email: { type: String, unique: true, required: true },
    passwordHash: { type: String, select: false },
    role: String,
    rollNo: String,
    isActive: { type: Boolean, default: true },
  }),
);
