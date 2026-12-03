import { config } from '../config/env.js';
import { audit } from '../services/auditService.js';
import { filterFor } from '../services/accessFilter.js';
import { hash } from '../utils/hash.js';
import { fail } from '../utils/errors.js';
import { enqueue } from '../services/jobService.js';
import { Document } from '../models/Document.js';
import { Version } from '../models/Version.js';
import { randomUUID } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function accept(req, file, existing) {
  const type = await fileTypeFromBuffer(file.buffer);
  if (
    !type ||
    !['application/pdf', 'image/png', 'image/jpeg', 'image/tiff', 'image/webp'].includes(type.mime)
  )
    throw fail(400, 'Unsupported file content');
  const digest = hash(file.buffer);
  const duplicates = await Version.find({ sha256: digest }).select('documentId');
  const duplicate = await Document.findOne({
    ...filterFor(req.user),
    _id: { $in: duplicates.map((v) => v.documentId) },
  });
  if (duplicate && !existing) return { duplicate: true, documentId: duplicate._id };
  await fs.mkdir(config.storage, { recursive: true });
  const fileKey = randomUUID() + '.' + type.ext;
  await fs.writeFile(path.join(config.storage, fileKey), file.buffer, { flag: 'wx' });
  const doc =
    existing ||
    (await Document.create({
      title: path.basename(file.originalname),
      category: 'other-student',
      createdBy: req.user._id,
    }));
  const version = await Version.create({
    documentId: doc._id,
    filename: path.basename(file.originalname),
    fileKey,
    mime: type.mime,
    sha256: digest,
    requestedBy: req.user._id,
  });
  await audit(req.user, existing ? 'VERSION_UPLOADED' : 'UPLOAD', doc._id, {
    versionId: version._id,
  });
  await enqueue(version);
  return { documentId: doc._id, versionId: version._id, jobId: version._id, state: version.state };
}
