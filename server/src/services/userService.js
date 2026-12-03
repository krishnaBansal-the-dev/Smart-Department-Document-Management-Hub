import { id } from '../utils/errors.js';

export function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    rollNo: user.rollNo,
    isActive: user.isActive,
  };
}
