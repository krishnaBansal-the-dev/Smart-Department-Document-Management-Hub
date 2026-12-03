import mongoose from 'mongoose';
const { Schema } = mongoose;
const schema = (fields) => new Schema(fields, { timestamps: true, strict: true });
export const Session = mongoose.model(
  'Session',
  schema({
    tokenHash: { type: String, unique: true },
    userId: Schema.Types.ObjectId,
    csrf: String,
    expiresAt: { type: Date, index: { expireAfterSeconds: 0 } },
  }),
);
