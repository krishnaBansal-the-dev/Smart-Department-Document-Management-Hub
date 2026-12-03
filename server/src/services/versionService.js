import { config } from '../config/env.js';
import { categories } from '../config/categories.js';
import { audit } from '../services/auditService.js';
import { fail } from '../utils/errors.js';
import { id } from '../utils/errors.js';
import { getDoc } from '../services/documentService.js';
import { accept } from '../services/storageService.js';
import { upload } from '../middleware/upload.js';
import { admin } from '../middleware/authorize.js';
import { writers } from '../middleware/authorize.js';
import { getQueue } from '../queue/queues.js';
import { enqueue } from '../services/jobService.js';
import { Version } from '../models/Version.js';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function uploadVersion(req, res) {
  const doc = await getDoc(req, true);
  if (!req.file) throw fail(400, 'File required');
  res.status(202).json(await accept(req, req.file, doc));
}

export async function listVersions(req, res) {
  const doc = await getDoc(req);
  const filter = { documentId: doc._id };
  if (req.user.role === 'Student' || req.user.role === 'Viewer')
    filter._id = doc.currentVersionId || null;
  res.json(await Version.find(filter).select('-fileKey -text').sort({ createdAt: -1 }));
}

export async function requestCloudOcr(req, res) {
  const doc = await getDoc(req, true);
  if (
    categories.find((c) => c.id === doc.category)?.sensitive ||
    req.body.confirmNonSensitive !== true
  )
    throw fail(400, 'Explicit non-sensitive approval required');
  if (process.env.CLOUD_OCR_ENABLED !== 'true') throw fail(503, 'Cloud OCR is not enabled');
  const v = await Version.findOne({ _id: id(req.params.versionId), documentId: doc._id });
  if (!v) throw fail(404, 'Version not found');
  if (String(doc.currentVersionId) === String(v._id))
    throw fail(409, 'Upload a new version before reprocessing the active version');
  v.cloudApproved = true;
  v.cloudRequested = true;
  v.state = 'queued';
  await v.save();
  const { getQueue } = await import('../queue/queues.js');
  const job = await getQueue().getJob(String(v._id));
  if (job) await job.remove();
  await enqueue(v);
  await audit(req.user, 'CLOUD_OCR_APPROVED', doc._id, { versionId: v._id });
  res.status(202).json({ jobId: v._id });
}

export async function deleteVersion(req, res) {
  const doc = await getDoc(req, true);
  const v = await Version.findOne({ _id: id(req.params.versionId), documentId: doc._id });
  if (!v) throw fail(404, 'Version not found');
  if (String(doc.currentVersionId) === String(v._id)) {
    doc.currentVersionId = undefined;
    doc.status = 'restricted';
    doc.verified = false;
    doc.revision++;
    await doc.save();
  }
  await audit(req.user, 'VERSION_DELETED', doc._id, { versionId: v._id });
  await Version.deleteOne({ _id: v._id });
  await fs.rm(path.join(config.storage, v.fileKey), { force: true });
  res.sendStatus(204);
}
