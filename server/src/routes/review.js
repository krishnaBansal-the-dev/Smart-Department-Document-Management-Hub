import { categories } from '../config/categories.js';
import { audit } from '../services/auditService.js';
import { fail } from '../utils/errors.js';
import { id } from '../utils/errors.js';
import { getDoc } from '../services/documentService.js';
import { Document } from '../models/Document.js';
import { Version } from '../models/Version.js';
import { Chunk } from '../models/Chunk.js';
import express from 'express';

const router = express.Router();
router.post('/api/documents/:id/approve/:versionId', async (req, res) => {
  const doc = await getDoc(req, true);
  if (req.body?.revision !== undefined && req.body.revision !== doc.revision)
    throw fail(409, 'Document changed before approval');
  if (doc.status === 'archived') throw fail(409, 'Restore the record before approval');
  const v = await Version.findOne({
    _id: id(req.params.versionId),
    documentId: doc._id,
    state: { $in: ['ready', 'needs_review'] },
  });
  if (!v) throw fail(409, 'Version is not ready');
  if (categories.find((c) => c.id === doc.category)?.studentVisible && !doc.studentIds.length)
    throw fail(400, 'Assign verified student ownership');
  const updated = await Document.findOneAndUpdate(
    { _id: doc._id, revision: doc.revision },
    {
      $set: { currentVersionId: v._id, verified: true, status: 'published' },
      $inc: { revision: 1 },
    },
    { new: true },
  );
  if (!updated) throw fail(409, 'Document changed');
  await Version.updateOne(
    { _id: v._id },
    { $set: { metadata: doc.metadata, category: doc.category, state: 'ready' } },
  );
  const catObj = categories.find((c) => c.id === updated.category);
  await Chunk.updateMany({ documentId: updated._id }, { $set: { isCurrent: false } });
  await Chunk.updateMany(
    { documentId: updated._id, versionId: v._id },
    {
      $set: {
        isCurrent: true,
        categoryId: updated.category,
        studentVisible: Boolean(catObj?.studentVisible),
        status: updated.status,
        studentIds: updated.studentIds || [],
      },
    },
  );
  await audit(req.user, 'VERSION_ACTIVATED', doc._id, { old: doc.currentVersionId, new: v._id });
  res.json(updated);
});
export default router;
