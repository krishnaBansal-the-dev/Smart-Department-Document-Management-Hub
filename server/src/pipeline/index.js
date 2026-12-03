import { sendProgress } from '../queue/events.js';
import { config } from '../config/env.js';
import { categories } from '../config/categories.js';
import { audit } from '../services/auditService.js';
import { id } from '../utils/errors.js';
import { extractAsync } from '../pipeline/extract.js';
import { read } from '../pipeline/readPdf.js';
import { visionOcr } from '../pipeline/visionOcr.js';
import { User } from '../models/User.js';
import { Document } from '../models/Document.js';
import { Version } from '../models/Version.js';
import { Link } from '../models/Link.js';
import path from 'node:path';

export async function processJob(job) {
  const version = await Version.findById(job.data.versionId);
  if (!version) return;
  const doc = await Document.findById(version.documentId);
  if (!doc || doc.status === 'deleted') return;
  await Version.updateOne({ _id: version._id }, { $set: { state: 'processing', error: null } });
  await sendProgress(job, 15);
  const file = path.join(config.storage, version.fileKey);
  try {
    let text,
      confidence = null,
      pageCount = 1,
      engine = 'tesseract';
    if (
      version.cloudRequested &&
      version.cloudApproved &&
      !categories.find((c) => c.id === doc.category)?.sensitive &&
      process.env.VISION_API_KEY &&
      ['image/png', 'image/jpeg', 'image/webp'].includes(version.mime)
    ) {
      try {
        text = await visionOcr(file);
        engine = 'google-vision';
      } catch {
        await audit(null, 'CLOUD_OCR_FALLBACK', doc._id, { versionId: version._id });
      }
    }
    if (!text) {
      const result = await read(file, version.mime);
      text = result.text;
      confidence = result.confidence;
      pageCount = result.pageCount;
    }
    await sendProgress(job, 80);
    const parsed = await extractAsync(text);
    const exists = await Document.exists({ _id: doc._id, status: { $ne: 'deleted' } });
    if (!exists) return;
    // Restrict the logical record before storing newly classified sensitive text.
    if (categories.find((c) => c.id === parsed.category)?.sensitive) {
      await Document.updateOne(
        { _id: doc._id, status: { $ne: 'deleted' } },
        {
          $set: { category: parsed.category, status: 'restricted', verified: false },
          $inc: { revision: 1 },
        },
      );
    }
    await Version.updateOne(
      { _id: version._id },
      {
        $set: {
          text,
          confidence,
          pageCount,
          engine,
          category: parsed.category,
          metadata: parsed.metadata,
          state: 'needs_review',
        },
      },
    );
    // Processing never publishes records or replaces an active version.
    if (!doc.currentVersionId)
      await Document.updateOne(
        { _id: doc._id, revision: doc.revision, status: { $ne: 'deleted' } },
        { $set: { category: parsed.category, metadata: parsed.metadata }, $inc: { revision: 1 } },
      );
    await sendProgress(job, 100);
    const user = await User.findById(version.requestedBy);
    await audit(user, 'OCR_RUN', doc._id, { versionId: version._id, engine });
    for (const ref of parsed.metadata.referenceNumbers) {
      const related = await Document.find({
        _id: { $ne: doc._id },
        status: { $ne: 'deleted' },
        'metadata.referenceNumbers': ref,
      }).limit(20);
      for (const target of related) {
        const [source, targetId] = [String(doc._id), String(target._id)].sort();
        await Link.updateOne(
          { source, target: targetId },
          { $setOnInsert: { relation: 'shared reference', createdBy: 'worker' } },
          { upsert: true },
        );
      }
    }
  } catch (error) {
    await Version.updateOne(
      { _id: version._id },
      { $set: { state: 'failed', error: String(error.message).slice(0, 300) } },
    );
    throw error;
  }
}
