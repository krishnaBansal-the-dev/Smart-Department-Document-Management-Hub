import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.env.IN_PROCESS_JOBS = 'true';
process.env.UPLOAD_DIR = path.join(directory, 'data/workflow-tests');
process.env.TESSDATA_PATH = path.join(directory, 'assets');
const { app } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { Document } = await import('../src/models/Document.js');
const { Version } = await import('../src/models/Version.js');
const { Audit } = await import('../src/models/AuditLog.js');
const { audit, verifyAudit } = await import('../src/services/auditService.js');
const { closeOcr } = await import('../src/pipeline/ocr.js');
const { connection } = await import('../src/config/redis.js');
test('complete scan, review, student, version, graph, export and audit workflow', async (t) => {
  const mongo = await MongoMemoryServer.create({
    binary: { downloadDir: path.join(directory, 'node_modules/.cache/mongodb') },
  });
  try {
    await mongoose.connect(mongo.getUri());
    const password = 'WorkflowPassword123';
    const passwordHash = await bcrypt.hash(password, 4);
    const users = {};
    for (const role of ['Admin', 'Staff', 'Student', 'Viewer'])
      users[role] = await User.create({
        name: role,
        email: role.toLowerCase() + '@test.invalid',
        passwordHash,
        role,
        rollNo: role === 'Student' ? '22BTCS088' : '',
      });
    const agents = {};
    const tokens = {};
    for (const role of Object.keys(users)) {
      agents[role] = request.agent(app);
      const login = await agents[role]
        .post('/api/auth/login')
        .send({ email: users[role].email, password })
        .expect(200);
      tokens[role] = login.body.csrf;
    }
    const admin = agents.Admin,
      student = agents.Student;
    const mutate = (agent, method, url, role = 'Admin') =>
      agent[method](url).set('x-csrf-token', tokens[role]);
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="100%" height="100%" fill="white"/><g font-family="Arial" font-size="42" fill="black"><text x="70" y="110">INTERNSHIP CERTIFICATE</text><text x="70" y="210">Name: Aarav Sharma</text><text x="70" y="310">Roll No: 22BTCS088</text><text x="70" y="410">Date: 14/08/2025</text><text x="70" y="510">Reference No: CSE/2025/42</text></g></svg>',
    );
    const png = await sharp(svg).png().toBuffer();
    const uploaded = await mutate(admin, 'post', '/api/uploads')
      .attach('files', png, 'internship.png')
      .expect(202);
    assert.ok(uploaded.body[0].jobId, JSON.stringify(uploaded.body));
    const docId = uploaded.body[0].documentId,
      versionId = uploaded.body[0].versionId;
    let job;
    for (let i = 0; i < 90; i++) {
      job = (await admin.get('/api/jobs/' + versionId)).body;
      if (['needs_review', 'failed'].includes(job.state)) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    assert.equal(job.state, 'needs_review', job.error);
    const raw = (await admin.get('/api/documents/' + docId + '/text/' + versionId).expect(200))
      .body;
    assert.match(raw.text, /INTERNSHIP/i);
    await student.get('/api/documents/' + docId).expect(404);
    let doc = (await admin.get('/api/documents/' + docId)).body;
    doc = (
      await mutate(admin, 'patch', '/api/documents/' + docId)
        .send({
          revision: doc.revision,
          title: 'Verified Internship',
          category: 'internship',
          studentIds: [String(users.Student._id)],
          metadata: { dates: ['2025-08-14'], names: ['Aarav Sharma'] },
        })
        .expect(200)
    ).body;
    await mutate(admin, 'post', '/api/documents/' + docId + '/approve/' + versionId).expect(200);
    await student.get('/api/documents/' + docId + '/file/' + versionId).expect(200);
    assert.equal((await student.get('/api/search?q=August%202025')).body.total, 1);
    await student.get('/api/search?format=csv').expect(403);
    await admin
      .get('/api/search?format=csv')
      .expect('Content-Type', /text\/csv/)
      .expect(200);
    const duplicate = await mutate(admin, 'post', '/api/uploads')
      .attach('files', png, 'duplicate.png')
      .expect(202);
    assert.equal(duplicate.body[0].duplicate, true);
    const v2 = await Version.create({
      documentId: docId,
      fileKey: 'pending.png',
      mime: 'image/png',
      filename: 'private-v2.png',
      state: 'needs_review',
      text: 'new version',
      requestedBy: users.Admin._id,
    });
    const workspace = (await student.get('/api/workspace').expect(200)).body;
    assert.equal(workspace.documents[0].latestVersion._id, versionId);
    await student.get('/api/documents/' + docId + '/text/' + v2._id).expect(404);
    const other = await Document.create({
      title: 'Project',
      category: 'project',
      status: 'published',
      verified: true,
      studentIds: [String(users.Student._id)],
    });
    await mutate(admin, 'post', '/api/documents/' + docId + '/links')
      .send({ target: String(other._id), relation: 'internship project' })
      .expect(201);
    const graph = (await student.get('/api/graph')).body;
    assert.equal(graph.links.length, 1);
    await mutate(admin, 'post', '/api/documents/' + docId + '/archive').expect(200);
    await student.get('/api/documents/' + docId).expect(404);
    await mutate(admin, 'post', '/api/documents/' + docId + '/restore').expect(200);
    await student.get('/api/documents/' + docId).expect(404);
    await mutate(admin, 'post', '/api/documents/' + docId + '/approve/' + versionId).expect(200);
    const updated = (await admin.get('/api/documents/' + docId)).body;
    await mutate(admin, 'patch', '/api/documents/' + docId)
      .send({ revision: updated.revision - 1, title: 'Stale edit' })
      .expect(409);
    await mutate(agents.Staff, 'delete', '/api/documents/' + docId, 'Staff').expect(403);
    await mutate(admin, 'delete', '/api/documents/' + docId + '/versions/' + v2._id).expect(204);
    if (process.env.RUN_SEMANTIC_TESTS === 'true') {
      const semantic = await student.get('/api/search?q=work%20experience&mode=hybrid').expect(200);
      assert.ok(semantic.body.total >= 1);
    }
    const versionDeletion = await Audit.findOne({ action: 'VERSION_DELETED' });
    assert.ok(versionDeletion);
    await Promise.all(
      Array.from({ length: 8 }, (_, i) => audit(users.Admin, 'CONCURRENCY_CHECK', docId, { i })),
    );
    assert.equal((await verifyAudit()).valid, true);
    await mutate(admin, 'delete', '/api/documents/' + docId).expect(204);
    assert.ok(await Audit.findOne({ action: 'DOCUMENT_DELETED' }));
    assert.equal((await verifyAudit()).valid, true);
    await Audit.updateOne({ sequence: 1 }, { $set: { action: 'TAMPERED' } });
    assert.equal((await verifyAudit()).valid, false);
  } finally {
    await closeOcr();
    connection.disconnect();
    await mongoose.disconnect();
    await mongo.stop();
  }
});
