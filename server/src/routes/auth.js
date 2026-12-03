import { config } from '../config/env.js';
import { audit } from '../services/auditService.js';
import { hash } from '../utils/hash.js';
import { fail } from '../utils/errors.js';
import { publicUser } from '../services/userService.js';
import { authenticate } from '../middleware/authenticate.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { randomBytes } from 'node:crypto';
import express from 'express';
import { loginLimit } from '../middleware/rateLimit.js';
import bcrypt from 'bcryptjs';
import path from 'node:path';

const router = express.Router();
router.post('/api/auth/login', loginLimit, async (req, res) => {
  if (req.get('origin') && req.get('origin') !== config.origin)
    throw fail(403, 'Origin not allowed');
  const email = String(req.body.email || '')
    .trim()
    .toLowerCase();
  const user = await User.findOne({ email, isActive: true }).select('+passwordHash');
  if (
    !user ||
    typeof req.body.password !== 'string' ||
    !(await bcrypt.compare(req.body.password, user.passwordHash))
  )
    throw fail(401, 'Invalid credentials');
  const token = randomBytes(32).toString('hex');
  const csrf = randomBytes(24).toString('hex');
  await Session.create({
    tokenHash: hash(token),
    userId: user._id,
    csrf,
    expiresAt: new Date(Date.now() + 8 * 3600000),
  });
  await audit(user, 'LOGIN', user._id);
  res.cookie('session', token, {
    httpOnly: true,
    secure: config.production,
    sameSite: 'strict',
    maxAge: 8 * 3600000,
    path: '/',
  });
  res.json({ user: publicUser(user), csrf });
});
router.use('/api/auth', authenticate);
router.get('/api/auth/me', (req, res) =>
  res.json({ user: publicUser(req.user), csrf: req.session.csrf }),
);
router.post('/api/auth/logout', async (req, res) => {
  await Session.deleteOne({ _id: req.session._id });
  res.clearCookie('session', { path: '/' }).sendStatus(204);
});
export default router;
