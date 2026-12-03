import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  documentId: mongoose.Schema.Types.ObjectId,
  versionId: mongoose.Schema.Types.ObjectId,
  ordinal: Number,
  text: String,
  embedding: [Number],
  // Copied access fields so vector/chunk queries can pre-filter before returning results.
  categoryId: String,
  studentVisible: { type: Boolean, default: false },
  status: { type: String, default: 'restricted' },
  isCurrent: { type: Boolean, default: true },
  studentIds: { type: [String], default: [] },
});

schema.index({ versionId: 1, ordinal: 1 }, { unique: true });
schema.index({ documentId: 1, isCurrent: 1 });
export const Chunk = mongoose.model('Chunk', schema);
