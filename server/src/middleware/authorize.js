import { fail } from '../utils/errors.js';

export const admin = (req, res, next) => {
  if (req.user.role !== 'Admin') throw fail(403, 'Admin required');
  next();
};

export const writers = (req, res, next) => {
  if (!['Admin', 'Faculty', 'Staff'].includes(req.user.role)) throw fail(403, 'Upload not allowed');
  next();
};
