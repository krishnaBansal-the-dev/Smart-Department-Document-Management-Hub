import { config } from '../config/env.js';
import { hash } from '../utils/hash.js';
import { fail } from '../utils/errors.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';

export async function authenticate(req, res, next) {
  const session =
    req.cookies.session &&
    (await Session.findOne({
      tokenHash: hash(req.cookies.session),
      expiresAt: { $gt: new Date() },
    }));
  const user = session && (await User.findOne({ _id: session.userId, isActive: true }));
  if (!user) throw fail(401, 'Login required');
  req.user = user;
  req.session = session;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    if (req.get('x-csrf-token') !== session.csrf) throw fail(403, 'Invalid CSRF token');
    if (req.get('origin') && req.get('origin') !== config.origin)
      throw fail(403, 'Origin not allowed');
  }
  next();
}
