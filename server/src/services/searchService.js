import { Document } from '../models/Document.js';
import { Version } from '../models/Version.js';
import { Chunk } from '../models/Chunk.js';
import { filterFor, canRead } from './accessFilter.js';
import { normalizeDate } from '../pipeline/dates.js';
import { embed, cosine } from '../pipeline/embed.js';
import { chunk } from '../pipeline/chunk.js';
import { redactSensitive } from '../pipeline/extract.js';
import { categories } from '../config/categories.js';
import { csvCell } from '../utils/csv.js';
import { audit } from './auditService.js';
import { fail } from '../utils/errors.js';
export async function searchDocuments(req, res) {
  const q = String(req.query.q || '')
      .trim()
      .slice(0, 200),
    mode = String(req.query.mode || 'keyword');
  if (!['keyword', 'semantic', 'hybrid'].includes(mode)) throw fail(400, 'Invalid search mode');
  for (const key of ['from', 'to'])
    if (req.query[key] && !normalizeDate(req.query[key])) throw fail(400, 'Invalid date filter');
  const exact = normalizeDate(q);
  const month =
    /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})$/i.exec(
      q,
    );
  const term =
    exact ||
    (month
      ? month[2] + '-' + String(new Date(month[1] + ' 1, 2000').getMonth() + 1).padStart(2, '0')
      : q);
  const filter = filterFor(req.user);
  const conditions = [];
  if (req.query.category) conditions.push({ category: String(req.query.category) });
  if (req.query.status) conditions.push({ status: String(req.query.status) });
  else conditions.push({ status: { $ne: 'archived' } });
  if (conditions.length) filter.$and = conditions;
  const queryVector = q && mode !== 'keyword' ? await embed(q) : null;
  const candidates = [];
  for await (const doc of Document.find(filter).cursor()) {
    const version = doc.currentVersionId && (await Version.findById(doc.currentVersionId));
    if (!version) continue;
    const metadata = JSON.stringify(doc.metadata || {});
    const hay = [doc.title, version.filename, metadata, version.text || ''].join('\n');
    if (req.query.from || req.query.to) {
      const dates = metadata.match(/\d{4}-\d{2}-\d{2}/g) || [];
      if (
        !dates.some(
          (d) => (!req.query.from || d >= req.query.from) && (!req.query.to || d <= req.query.to),
        )
      )
        continue;
    }
    const at = hay.toLowerCase().indexOf(term.toLowerCase());
    const keyword = !q ? 1 : at >= 0 ? 1 : 0;
    let semantic = 0,
      excerpt = hay.slice(Math.max(0, at - 50), Math.max(0, at - 50) + 240);
    if (queryVector) {
      let chunks = await Chunk.find({ versionId: version._id, isCurrent: true }).sort({ ordinal: 1 });
      if (!chunks.length) {
        const passages = chunk(version.text || doc.title);
        const catObj = categories.find((c) => c.id === doc.category);
        for (let i = 0; i < passages.length; i++) {
          const vector = await embed(passages[i]);
          await Chunk.updateOne(
            { versionId: version._id, ordinal: i },
            {
              $set: {
                documentId: doc._id,
                text: passages[i],
                embedding: vector,
                categoryId: doc.category,
                studentVisible: Boolean(catObj?.studentVisible),
                status: doc.status,
                isCurrent: true,
                studentIds: doc.studentIds || [],
              },
            },
            { upsert: true },
          );
        }
        chunks = await Chunk.find({ versionId: version._id, isCurrent: true });
      }
      for (const passage of chunks) {
        const score = cosine(queryVector, passage.embedding);
        if (score > semantic) {
          semantic = score;
          if (!keyword) excerpt = passage.text.slice(0, 240);
        }
      }
    }
    if (mode === 'keyword' && !keyword) continue;
    if (mode === 'semantic' && q && semantic < 0.15) continue;
    if (mode === 'hybrid' && !keyword && semantic < 0.15) continue;
    const current = await Document.findById(doc._id);
    if (!canRead(req.user, current) || String(current.currentVersionId) !== String(version._id))
      continue;
    candidates.push({
      id: doc._id,
      title: doc.title,
      category: doc.category,
      status: doc.status,
      versionId: version._id,
      updatedAt: doc.updatedAt,
      snippet: ['Student', 'Viewer'].includes(req.user.role) ? redactSensitive(excerpt) : excerpt,
      match: term,
      keyword,
      semantic,
    });
  }
  const keywordRanks = new Map(
    [...candidates].sort((a, b) => b.keyword - a.keyword).map((d, i) => [String(d.id), i + 1]),
  );
  const semanticRanks = new Map(
    [...candidates].sort((a, b) => b.semantic - a.semantic).map((d, i) => [String(d.id), i + 1]),
  );
  for (const doc of candidates)
    doc.score =
      mode === 'hybrid'
        ? (doc.keyword ? 1 / (60 + keywordRanks.get(String(doc.id))) : 0) +
          1 / (60 + semanticRanks.get(String(doc.id)))
        : mode === 'semantic'
          ? doc.semantic
          : doc.keyword;
  candidates.sort((a, b) => b.score - a.score || new Date(b.updatedAt) - new Date(a.updatedAt));
  if (req.query.format === 'csv') {
    if (!['Admin', 'Staff', 'Faculty'].includes(req.user.role))
      throw fail(403, 'Export not allowed');
    await audit(req.user, 'EXPORT', 'search', { count: candidates.length });
    return res
      .type('text/csv')
      .attachment('documents.csv')
      .send(
        [
          'id,title,category,status',
          ...candidates.map((r) => [r.id, r.title, r.category, r.status].map(csvCell).join(',')),
        ].join('\r\n'),
      );
  }
  const page = Math.max(1, Number(req.query.page) || 1);
  res.json({
    results: candidates.slice((page - 1) * 20, page * 20),
    total: candidates.length,
    page,
    pages: Math.ceil(candidates.length / 20),
  });
}
