import { config } from '../config/env.js';
import { categories } from '../config/categories.js';
import { audit } from '../services/auditService.js';
import { filterFor } from '../services/accessFilter.js';
import { fail } from '../utils/errors.js';
import { id } from '../utils/errors.js';
import { getDoc } from '../services/documentService.js';
import { admin } from '../middleware/authorize.js';
import { User } from '../models/User.js';
import { Document } from '../models/Document.js';
import { Version } from '../models/Version.js';
import { Link } from '../models/Link.js';
import { Chunk } from '../models/Chunk.js';
import express from 'express';
import sharp from 'sharp';
import { normalizeDate } from '../pipeline/dates.js';
import fs from 'node:fs/promises';
import path from 'node:path';

const router = express.Router();
router.get('/api/categories', (req, res) =>
  res.json(
    categories.filter(
      (c) =>
        req.user.role === 'Admin' ||
        (!c.sensitive && (req.user.role !== 'Student' || c.studentVisible)),
    ),
  ),
);
router.get('/api/documents', async (req, res) => {
  const filter = filterFor(req.user);
  if (req.query.category) filter.$and = [{ category: String(req.query.category) }];
  if (req.query.status)
    filter.$and = [...(filter.$and || []), { status: String(req.query.status) }];
  const page = Math.max(1, Number(req.query.page) || 1);
  res.json(
    await Document.find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * 50)
      .limit(50),
  );
});
router.get('/api/documents/:id', async (req, res) => res.json(await getDoc(req)));
router.get('/api/documents/:id/file/:versionId', async (req, res) => {
  const doc = await getDoc(req);
  const version = await Version.findOne({ _id: id(req.params.versionId), documentId: doc._id });
  if (
    !version ||
    (['Student', 'Viewer'].includes(req.user.role) &&
      String(doc.currentVersionId) !== String(version._id))
  )
    throw fail(404, 'File not found');
  res.set('Cache-Control', 'private, no-store');
  if (req.query.info === 'true' && version.mime.startsWith('image/')) {
    const metadata = await sharp(path.join(config.storage, version.fileKey)).metadata();
    return res.json({ pages: metadata.pages || 1 });
  }
  if (version.mime === 'image/tiff' && req.query.preview === 'true') {
    const file = path.join(config.storage, version.fileKey);
    const metadata = await sharp(file).metadata();
    const page = Math.max(0, Number(req.query.page) || 0);
    if (page >= (metadata.pages || 1)) throw fail(400, 'Page outside document');
    return res.type('image/png').send(await sharp(file, { page }).png().toBuffer());
  }
  if (req.query.download === 'true') res.attachment(version.filename);
  res.type(version.mime);
  res.sendFile(version.fileKey, { root: config.storage });
});
router.patch('/api/documents/:id', async (req, res) => {
  const doc = await getDoc(req, true);
  if (!Number.isInteger(req.body.revision)) throw fail(400, 'Supply current revision');
  const changes = {};
  if (req.body.title !== undefined) {
    if (typeof req.body.title !== 'string' || !req.body.title.trim())
      throw fail(400, 'Title required');
    changes.title = req.body.title.slice(0, 300);
  }
  if (req.body.category !== undefined) {
    if (!categories.some((c) => c.id === req.body.category)) throw fail(400, 'Invalid category');
    if (categories.find((c) => c.id === req.body.category).sensitive && req.user.role !== 'Admin')
      throw fail(403, 'Admin required for sensitive classification');
    changes.category = req.body.category;
  }
  if (req.body.studentIds !== undefined) {
    if (!Array.isArray(req.body.studentIds) || req.body.studentIds.length > 100)
      throw fail(400, 'Invalid student list');
    const users = await User.find({
      _id: { $in: req.body.studentIds.map(id) },
      role: 'Student',
      isActive: true,
    });
    if (users.length !== new Set(req.body.studentIds).size) throw fail(400, 'Unknown student');
    changes.studentIds = req.body.studentIds;
  }
  if (req.body.metadata !== undefined) {
    if (
      typeof req.body.metadata !== 'object' ||
      Array.isArray(req.body.metadata) ||
      !req.body.metadata
    )
      throw fail(400, 'Metadata object required');
    const metadata = req.body.metadata;
    for (const key of [
      'names',
      'dates',
      'facultyIds',
      'rollNumbers',
      'patentNumbers',
      'referenceNumbers',
      'amounts',
    ])
      if (
        metadata[key] !== undefined &&
        (!Array.isArray(metadata[key]) ||
          metadata[key].length > 100 ||
          metadata[key].some((v) => typeof v !== 'string' || v.length > 500))
      )
        throw fail(400, 'Invalid metadata field ' + key);
    if (metadata.dates?.some((d) => !normalizeDate(d)))
      throw fail(400, 'Use valid YYYY-MM-DD dates');
    changes.metadata = metadata;
  }
  changes.verified = false;
  if (doc.status === 'published') changes.status = 'restricted';
  const updated = await Document.findOneAndUpdate(
    { _id: doc._id, revision: req.body.revision },
    { $set: changes, $inc: { revision: 1 } },
    { new: true },
  );
  if (!updated) throw fail(409, 'Document changed, reload before saving');
  const catObj = categories.find((c) => c.id === updated.category);
  await Chunk.updateMany(
    { documentId: updated._id },
    {
      $set: {
        categoryId: updated.category,
        studentVisible: Boolean(catObj?.studentVisible),
        status: updated.status,
        studentIds: updated.studentIds || [],
      },
    },
  );
  await audit(req.user, 'FIELD_CHANGED', doc._id, { old: doc.toObject(), new: changes });
  res.json(updated);
});
for (const [action, status] of [
  ['archive', 'archived'],
  ['restore', 'restricted'],
])
  router.post(`/api/documents/:id/${action}`, async (req, res) => {
    const doc = await getDoc(req, true);
    doc.status = status;
    doc.revision++;
    await doc.save();
    await Chunk.updateMany({ documentId: doc._id }, { $set: { status } });
    await audit(req.user, action.toUpperCase(), doc._id);
    res.json(doc);
  });
router.delete('/api/documents/:id', admin, async (req, res) => {
  const doc = await getDoc(req, true);
  doc.status = 'deleted';
  doc.revision++;
  await doc.save();
  await audit(req.user, 'DOCUMENT_DELETED', doc._id, { title: doc.title });
  const versions = await Version.find({ documentId: doc._id });
  for (const v of versions) await fs.rm(path.join(config.storage, v.fileKey), { force: true });
  await Version.deleteMany({ documentId: doc._id });
  await Chunk.deleteMany({ documentId: doc._id });
  await Link.deleteMany({ $or: [{ source: String(doc._id) }, { target: String(doc._id) }] });
  await Document.deleteOne({ _id: doc._id });
  res.sendStatus(204);
});
export default router;
