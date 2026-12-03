import mongoose from 'mongoose';
const { Schema } = mongoose;
const schema = (fields) => new Schema(fields, { timestamps: true, strict: true });
export const Version = mongoose.model(
  'Version',
  schema({
    documentId: Schema.Types.ObjectId,
    filename: String,
    fileKey: String,
    mime: String,
    sha256: String,
    state: { type: String, default: 'queued' },
    text: String,
    confidence: Number,
    pageCount: Number,
    metadata: Schema.Types.Mixed,
    category: String,
    error: String,
    engine: String,
    requestedBy: Schema.Types.ObjectId,
    cloudApproved: { type: Boolean, default: false },
    cloudRequested: { type: Boolean, default: false },
  }),
);
Version.schema.index({ documentId: 1, createdAt: 1 });
