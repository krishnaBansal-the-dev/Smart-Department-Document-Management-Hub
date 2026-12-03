import express from 'express';
import bcrypt from 'bcryptjs';
import { Document } from '../models/Document.js';
import { Version } from '../models/Version.js';
import { User } from '../models/User.js';
import { Session } from '../models/Session.js';
import { Audit } from '../models/AuditLog.js';
import { Link } from '../models/Link.js';
import { categories } from '../config/categories.js';
import { filterFor, canRead } from '../services/accessFilter.js';
import { getDoc } from '../services/documentService.js';
import { redactSensitive } from '../pipeline/extract.js';
import { writers, admin } from '../middleware/authorize.js';
import { fail, id } from '../utils/errors.js';
import { audit, verifyAudit } from '../services/auditService.js';
import { getQueue } from '../queue/queues.js';
import { enqueue } from '../services/jobService.js';
const router = express.Router();
router.get('/api/workspace', async (req, res) => {
  const docs = await Document.find(filterFor(req.user)).sort({ updatedAt: -1 }).lean();
  const versionFilter = ['Student', 'Viewer'].includes(req.user.role)
    ? { _id: { $in: docs.map((d) => d.currentVersionId).filter(Boolean) } }
    : { documentId: { $in: docs.map((d) => d._id) } };
  const versions = await Version.find(versionFilter)
    .select('-text -fileKey -metadata')
    .sort({ createdAt: -1 })
    .lean();
  const latest = new Map();
  for (const v of versions)
    if (!latest.has(String(v.documentId))) latest.set(String(v.documentId), v);
  res.json({
    documents: docs.map((d) => ({ ...d, latestVersion: latest.get(String(d._id)) })),
    categories: categories.filter(
      (c) =>
        req.user.role === 'Admin' ||
        (!c.sensitive && (req.user.role !== 'Student' || c.studentVisible)),
    ),
    cloudEnabled: process.env.CLOUD_OCR_ENABLED === 'true',
  });
});
router.get('/api/students', writers, async (req, res) =>
  res.json(
    await User.find({ role: 'Student', isActive: true }).select('_id name rollNo').limit(1000),
  ),
);
router.get('/api/documents/:id/text/:versionId', async (req, res) => {
  const doc = await getDoc(req);
  const v = await Version.findOne({ _id: id(req.params.versionId), documentId: doc._id });
  if (
    !v ||
    (['Student', 'Viewer'].includes(req.user.role) &&
      String(doc.currentVersionId) !== String(v._id))
  )
    throw fail(404, 'Version not found');
  const rawText = v.text || '';
  res.json({
    text: ['Student', 'Viewer'].includes(req.user.role) ? redactSensitive(rawText) : rawText,
    metadata: v.metadata || {},
    category: v.category,
    confidence: v.confidence,
  });
});
router.get('/api/documents/:id/timeline', writers, async (req, res) => {
  const doc = await getDoc(req);
  const records = await Audit.find({
    entityId: String(doc._id),
    action: {
      $in: [
        'FIELD_CHANGED',
        'VERSION_UPLOADED',
        'VERSION_ACTIVATED',
        'VERSION_DELETED',
        'ARCHIVE',
        'RESTORE',
        'OCR_RUN',
      ],
    },
  })
    .sort({ createdAt: -1 })
    .limit(200);
  res.json(records);
});
router.post('/api/documents/:id/retry/:versionId', writers, async (req, res) => {
  const doc = await getDoc(req, true);
  const v = await Version.findOne({ _id: id(req.params.versionId), documentId: doc._id });
  if (!v || !['failed', 'queued'].includes(v.state))
    throw fail(409, 'Only failed or queued versions can be retried');
  const job = await getQueue().getJob(String(v._id));
  if (job) await job.remove();
  v.state = 'queued';
  v.error = undefined;
  await v.save();
  await enqueue(v);
  res.status(202).json({ jobId: v._id });
});
router.get('/api/graph', async (req, res) => {
  const docs = await Document.find(filterFor(req.user)).select('_id title category status').lean();
  const ids = docs.map((d) => String(d._id));
  const links = await Link.find({ source: { $in: ids }, target: { $in: ids } }).lean();
  res.json({ nodes: docs, links });
});
router.delete('/api/documents/:id/links/:linkId', writers, async (req, res) => {
  const doc = await getDoc(req, true);
  const link = await Link.findOne({
    _id: id(req.params.linkId),
    $or: [{ source: String(doc._id) }, { target: String(doc._id) }],
  });
  if (!link) throw fail(404, 'Link not found');
  const other = await Document.findById(
    link.source === String(doc._id) ? link.target : link.source,
  );
  if (!canRead(req.user, other)) throw fail(404, 'Link not found');
  await link.deleteOne();
  await audit(req.user, 'LINK_REMOVED', doc._id, { linkId: link._id });
  res.sendStatus(204);
});
router.get('/api/audit/verify', admin, async (req, res) => res.json(await verifyAudit()));
router.post('/api/account/password', async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (
    typeof req.body.currentPassword !== 'string' ||
    !(await bcrypt.compare(req.body.currentPassword, user.passwordHash))
  )
    throw fail(400, 'Current password is incorrect');
  if (typeof req.body.password !== 'string' || req.body.password.length < 12)
    throw fail(400, 'Use at least 12 characters');
  user.passwordHash = await bcrypt.hash(req.body.password, 12);
  await user.save();
  await Session.deleteMany({ userId: user._id, _id: { $ne: req.session._id } });
  await audit(user, 'PASSWORD_CHANGED', user._id);
  res.sendStatus(204);
});
export default router;
