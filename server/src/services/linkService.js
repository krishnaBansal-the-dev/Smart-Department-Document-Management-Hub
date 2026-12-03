import { audit } from '../services/auditService.js';
import { canRead } from '../services/accessFilter.js';
import { fail } from '../utils/errors.js';
import { id } from '../utils/errors.js';
import { getDoc } from '../services/documentService.js';
import { Document } from '../models/Document.js';
import { Link } from '../models/Link.js';

export async function listLinks(req, res) {
  const doc = await getDoc(req);
  const links = await Link.find({
    $or: [{ source: String(doc._id) }, { target: String(doc._id) }],
  });
  const result = [];
  for (const link of links) {
    const other = await Document.findById(
      link.source === String(doc._id) ? link.target : link.source,
    );
    if (canRead(req.user, other))
      result.push({ id: link._id, relation: link.relation, document: other });
  }
  res.json(result);
}

export async function createLink(req, res) {
  const doc = await getDoc(req, true);
  const target = await Document.findById(id(req.body.target));
  if (!canRead(req.user, target) || String(doc._id) === String(target._id))
    throw fail(400, 'Invalid related document');
  const [source, targetId] = [String(doc._id), String(target._id)].sort();
  const link = await Link.findOneAndUpdate(
    { source, target: targetId },
    {
      $set: {
        relation: String(req.body.relation || 'related').slice(0, 100),
        createdBy: String(req.user._id),
      },
    },
    { upsert: true, new: true },
  );
  await audit(req.user, 'LINK_ADDED', doc._id, { linkId: link._id });
  res.status(201).json(link);
}
