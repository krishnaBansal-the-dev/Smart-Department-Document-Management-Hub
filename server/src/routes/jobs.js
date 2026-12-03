import express from 'express';
import { Version } from '../models/Version.js';
import { Document } from '../models/Document.js';
import { canRead } from '../services/accessFilter.js';
import { id, fail } from '../utils/errors.js';
const router = express.Router();
async function status(req) {
  const v = await Version.findById(id(req.params.id));
  const doc = v && (await Document.findById(v.documentId));
  const canOpen = canRead(req.user, doc);
  if (
    !doc ||
    doc.status === 'deleted' ||
    (!canOpen && String(v.requestedBy) !== String(req.user._id))
  )
    throw fail(404, 'Job not found');
  return {
    id: v._id,
    state: v.state,
    error: v.error,
    documentId: canOpen ? doc._id : null,
    adminReviewRequired: !canOpen,
  };
}
router.get('/api/jobs/:id', async (req, res) => res.json(await status(req)));
router.get('/api/jobs/:id/events', async (req, res) => {
  await status(req);
  res.set({ 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
  res.flushHeaders();
  let stopped = false;
  req.on('close', () => {
    stopped = true;
  });
  while (!stopped) {
    try {
      const data = await status(req);
      res.write('data: ' + JSON.stringify(data) + '\n\n');
      if (['ready', 'needs_review', 'failed'].includes(data.state)) break;
    } catch {
      res.write('event: error\ndata: {}\n\n');
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  res.end();
});
export default router;
