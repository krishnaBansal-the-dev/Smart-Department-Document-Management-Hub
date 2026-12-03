import mongoose from 'mongoose';

export const fail = (status, message) => Object.assign(new Error(message), { status });
export const id = (value) => {
  if (!mongoose.isValidObjectId(value)) throw fail(400, 'Invalid ID');
  return value;
};
