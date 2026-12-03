import mongoose from 'mongoose';
const { Schema } = mongoose;
const schema = (fields) => new Schema(fields, { timestamps: true, strict: true });
export const Document = mongoose.model(
  'Document',
  schema({
    title: String,
    category: String,
    studentIds: [String],
    verified: { type: Boolean, default: false },
    status: { type: String, default: 'restricted' },
    currentVersionId: Schema.Types.ObjectId,
    createdBy: Schema.Types.ObjectId,
    metadata: Schema.Types.Mixed,
    revision: { type: Number, default: 0 },
  }),
);
