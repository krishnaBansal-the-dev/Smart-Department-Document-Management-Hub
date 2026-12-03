import { roles } from '../config/permissions.js';
import { audit } from '../services/auditService.js';
import { hash } from '../utils/hash.js';
import { fail } from '../utils/errors.js';
import { id } from '../utils/errors.js';
import { publicUser } from '../services/userService.js';
import { admin } from '../middleware/authorize.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import express from 'express';
import bcrypt from 'bcryptjs';

const router = express.Router();
router.get('/api/users', admin, async (req, res) =>
  res.json((await User.find().limit(500)).map(publicUser)),
);
router.post('/api/users', admin, async (req, res) => {
  const { name, email, password, role, rollNo } = req.body;
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof email !== 'string' ||
    !email.includes('@') ||
    typeof password !== 'string' ||
    password.length < 12 ||
    !roles.includes(role)
  )
    throw fail(400, 'Provide name, email, role and a password of at least 12 characters');
  const user = await User.create({
    name,
    email: email.toLowerCase().trim(),
    passwordHash: await bcrypt.hash(password, 12),
    role,
    rollNo,
  });
  await audit(req.user, 'USER_CREATED', user._id);
  res.status(201).json(publicUser(user));
});
router.patch('/api/users/:id', admin, async (req, res) => {
  if (String(req.user._id) === req.params.id)
    throw fail(400, 'Use another administrator to change your account');
  if (req.body.role && !roles.includes(req.body.role)) throw fail(400, 'Invalid role');
  const changes = {};
  for (const key of ['role', 'isActive', 'rollNo'])
    if (req.body[key] !== undefined) changes[key] = req.body[key];
  const user = await User.findByIdAndUpdate(id(req.params.id), changes, { new: true });
  if (!user) throw fail(404, 'User not found');
  await Session.deleteMany({ userId: user._id });
  await audit(req.user, 'USER_UPDATED', user._id, changes);
  res.json(publicUser(user));
});
export default router;
