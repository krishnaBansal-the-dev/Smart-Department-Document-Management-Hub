import mongoose from 'mongoose';
const { Schema } = mongoose;
const schema = (fields) => new Schema(fields, { timestamps: true, strict: true });
export const Link = mongoose.model(
  'Link',
  schema({ source: String, target: String, relation: String, createdBy: String }),
);
Link.schema.index({ source: 1, target: 1 }, { unique: true });
