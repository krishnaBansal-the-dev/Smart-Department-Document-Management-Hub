import mongoose from 'mongoose';
const schema = new mongoose.Schema(
  {
    actorId: String,
    actorName: String,
    action: String,
    entityId: String,
    details: mongoose.Schema.Types.Mixed,
    sequence: Number,
    prevHash: String,
    rowHash: String,
  },
  { timestamps: true, minimize: false },
);
schema.index({ sequence: 1 }, { unique: true, sparse: true });
export const Audit = mongoose.model('Audit', schema);
