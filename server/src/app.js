import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import workspace from './routes/workspace.js';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { apiLimit } from './middleware/rateLimit.js';
import { authenticate } from './middleware/authenticate.js';
import health from './routes/health.js';
import auth from './routes/auth.js';
import documents from './routes/documents.js';
import users from './routes/users.js';
import uploads from './routes/uploads.js';
import versions from './routes/versions.js';
import jobs from './routes/jobs.js';
import review from './routes/review.js';
import search from './routes/search.js';
import audit from './routes/audit.js';
import links from './routes/links.js';
export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet(), express.json({ limit: '128kb' }), cookieParser());
app.use(apiLimit);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(health, auth);
app.use('/api', authenticate);
app.use(workspace);
app.use(documents);
app.use(users);
app.use(uploads);
app.use(versions);
app.use(jobs);
app.use(review);
app.use(search);
app.use(audit);
app.use(links);
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*path}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((error, req, res, next) => {
  console.error(error.message);
  const status =
    error.status ||
    (error.code === 'LIMIT_FILE_SIZE'
      ? 413
      : error.code === 11000
        ? 409
        : error.name === 'CastError'
          ? 400
          : 500);
  res.status(status).json({ error: status === 500 ? 'Internal server error' : error.message });
});
