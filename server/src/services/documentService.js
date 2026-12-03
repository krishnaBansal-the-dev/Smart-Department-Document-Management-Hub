import { canRead } from '../services/accessFilter.js';
import { canEdit } from '../services/accessFilter.js';
import { fail } from '../utils/errors.js';
import { id } from '../utils/errors.js';
import { Document } from '../models/Document.js';

export async function getDoc(req, edit = false) {
  const doc = await Document.findById(id(req.params.id));
  if (!(edit ? canEdit(req.user, doc) : canRead(req.user, doc)))
    throw fail(404, 'Document not found');
  return doc;
}
