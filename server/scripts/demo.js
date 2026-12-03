import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
const serverDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(serverDirectory);
if (process.env.NODE_ENV === 'production') throw new Error('Demo mode is disabled in production');
if (!process.env.DEMO_PASSWORD || process.env.DEMO_PASSWORD.length < 12)
  throw new Error('Set DEMO_PASSWORD (12+ characters) in server/.env');
if (!process.env.DEMO_EMAIL_DOMAIN || !/^[a-z0-9.-]+$/i.test(process.env.DEMO_EMAIL_DOMAIN))
  throw new Error('Set a valid DEMO_EMAIL_DOMAIN in server/.env');
if (!process.env.DEMO_DATA_DIR || !process.env.DEMO_HOST)
  throw new Error('Set DEMO_DATA_DIR and DEMO_HOST in server/.env');
const demoData = path.resolve(process.env.DEMO_DATA_DIR);
process.env.TEMP = path.join(demoData, 'tmp');
process.env.TMP = process.env.TEMP;
await fs.mkdir(process.env.TEMP, { recursive: true });
// A temporary database and in-process queue define demo mode; persistent mode uses MONGO_URI/REDIS_URL.
process.env.IN_PROCESS_JOBS = 'true';
process.env.UPLOAD_DIR = path.join(demoData, 'uploads');
const mongo = await MongoMemoryServer.create({
  binary: { downloadDir: path.join(serverDirectory, 'node_modules/.cache/mongodb') },
});
process.env.MONGO_URI = mongo.getUri();
const { config, validateConfig } = await import('../src/config/env.js');
validateConfig();
await mongoose.connect(process.env.MONGO_URI);
const { User } = await import('../src/models/User.js');
const { Document } = await import('../src/models/Document.js');
const { Version } = await import('../src/models/Version.js');
const { Link } = await import('../src/models/Link.js');
const { audit } = await import('../src/services/auditService.js');
const { app } = await import('../src/app.js');
const password = process.env.DEMO_PASSWORD;
const passwordHash = await bcrypt.hash(password, 10);
const people = {};
for (const [role, name, rollNo] of [
  ['Admin', 'Ananya Rao', ''],
  ['Staff', 'Ravi Kumar', ''],
  ['Faculty', 'Dr. Meera Nair', ''],
  ['Viewer', 'Department Visitor', ''],
  ['Student', 'Aarav Sharma', '22BTCS088'],
])
  people[role] = await User.create({
    name,
    email: role.toLowerCase() + '@' + process.env.DEMO_EMAIL_DOMAIN,
    passwordHash,
    role,
    rollNo,
  });
await fs.mkdir(process.env.UPLOAD_DIR, { recursive: true });
function makePdf(lines) {
  const escape = (s) => s.replace(/[()\\]/g, '\\$&');
  const stream =
    'BT /F1 14 Tf 60 760 Td ' +
    lines.map((line, i) => (i ? '0 -30 Td ' : '') + '(' + escape(line) + ') Tj').join(' ') +
    ' ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n',
    offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n';
  });
  const start = Buffer.byteLength(pdf);
  pdf +=
    'xref\n0 6\n0000000000 65535 f \n' +
    offsets
      .slice(1)
      .map((n) => String(n).padStart(10, '0') + ' 00000 n \n')
      .join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' +
    start +
    '\n%%EOF';
  return Buffer.from(pdf);
}
const specs = [
  ['AI Research Grant - Sanction Letter', 'grant', 'published'],
  ['Summer Internship - Aarav Sharma', 'internship', 'published'],
  ['Smart Campus Research Paper', 'research-paper', 'published'],
  ['Department Faculty Meeting - August', 'minutes', 'published'],
  ['Merit Scholarship - Aarav Sharma', 'scholarship', 'published'],
  ['Smart Irrigation Patent Application', 'patent', 'restricted'],
  ['B.Tech Project - Campus Energy Monitor', 'project', 'restricted'],
  ['Workshop on Responsible AI', 'event', 'published'],
  ['Accreditation Report 2025', 'accreditation', 'archived'],
  ['Examination Discipline Notice', 'ufm', 'restricted'],
  ['Laboratory Equipment Purchase', 'budget', 'published'],
  ['Semester Registration Circular', 'circular', 'published'],
];
const records = [];
for (let i = 0; i < specs.length; i++) {
  const [title, category, status] = specs[i];
  const metadata = {
    names:
      category === 'internship' || category === 'scholarship'
        ? ['Aarav Sharma']
        : ['Dr. Meera Nair'],
    dates: ['2025-08-14'],
    rollNumbers: ['22BTCS088'],
    referenceNumbers: [i < 3 ? 'CSE/GRANT/2025/42' : 'CSE/2025/' + (100 + i)],
    amounts: category === 'grant' ? ['INR 500000'] : [],
  };
  const lines = [
    'DEPARTMENT OF COMPUTER SCIENCE',
    'SYNTHETIC DEMO RECORD',
    title,
    'Date: 14/08/2025',
    'Name: ' + metadata.names[0],
    'Roll No: 22BTCS088',
    'Reference No: ' + metadata.referenceNumbers[0],
    category === 'grant'
      ? 'Research funding sanction amount: INR 500000'
      : 'Submitted for departmental records.',
  ];
  const pdf = makePdf(lines);
  const filename = 'demo-' + (i + 1) + '.pdf';
  await fs.writeFile(path.join(process.env.UPLOAD_DIR, filename), pdf);
  const doc = await Document.create({
    title,
    category,
    status,
    verified: status === 'published',
    studentIds: ['internship', 'scholarship', 'project'].includes(category)
      ? [String(people.Student._id)]
      : [],
    metadata,
    createdBy: people.Admin._id,
  });
  const v = await Version.create({
    documentId: doc._id,
    filename,
    fileKey: filename,
    mime: 'application/pdf',
    sha256: createHash('sha256').update(pdf).digest('hex'),
    state: status === 'restricted' ? 'needs_review' : 'ready',
    text: lines.join('\n'),
    metadata,
    category,
    engine: 'demo fixture',
    requestedBy: people.Admin._id,
  });
  if (status !== 'restricted') {
    doc.currentVersionId = v._id;
    await doc.save();
  }
  await audit(people.Admin, 'UPLOAD', doc._id, { versionId: v._id, source: 'synthetic demo' });
  records.push(doc);
}
for (const [a, b] of [
  [0, 2],
  [0, 6],
  [1, 6],
  [2, 7],
])
  await Link.create({
    source: String(records[a]._id),
    target: String(records[b]._id),
    relation: 'related research',
    createdBy: String(people.Admin._id),
  });
const listener = app.listen(config.port, process.env.DEMO_HOST, () =>
  console.log(
    'Folio demo ' +
      config.origin +
      ' | admin@' +
      process.env.DEMO_EMAIL_DOMAIN +
      ' | password: your DEMO_PASSWORD setting',
  ),
);
async function shutdown() {
  listener.close();
  const { closeOcr } = await import('../src/pipeline/ocr.js');
  await closeOcr();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
