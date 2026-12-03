import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Document } from '../src/models/Document.js';
import { Version } from '../src/models/Version.js';
import { Audit } from '../src/models/AuditLog.js';
import { connection } from '../src/config/redis.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
test('API login, access isolation, CSRF and deletion audit', async () => {
  const mongo = await MongoMemoryServer.create({
    binary: {
      downloadDir: path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        '../node_modules/.cache/mongodb',
      ),
    },
  });
  try {
    await mongoose.connect(mongo.getUri());
    const password = 'StrongTestPassword123';
    const passwordHash = await bcrypt.hash(password, 4);
    const student = await User.create({
      name: 'Student',
      email: 'student@example.test',
      passwordHash,
      role: 'Student',
    });
    await User.create({ name: 'Admin', email: 'admin@example.test', passwordHash, role: 'Admin' });
    const owned = await Document.create({
      title: 'Internship',
      category: 'internship',
      status: 'published',
      verified: true,
      studentIds: [String(student._id)],
    });
    const secret = await Document.create({
      title: 'Secret',
      category: 'ufm',
      status: 'published',
      verified: true,
    });
    const version = await Version.create({
      documentId: owned._id,
      filename: 'certificate.pdf',
      text: 'August certificate 2025-08-14',
      state: 'ready',
      fileKey: 'missing-test.pdf',
    });
    owned.currentVersionId = version._id;
    await owned.save();
    const client = request.agent(app);
    const login = await client
      .post('/api/auth/login')
      .send({ email: student.email, password })
      .expect(200);
    assert.ok(login.body.csrf);
    assert.equal(login.body.user.passwordHash, undefined);
    const list = await client.get('/api/documents').expect(200);
    assert.equal(list.body.length, 1);
    await client.get('/api/documents/' + secret._id).expect(404);
    await client.get('/api/audit').expect(403);
    await client.post('/api/auth/logout').expect(403);
    const search = await client.get('/api/search?q=14/08/2025').expect(200);
    assert.equal(search.body.results.length, 1);
    await client
      .delete('/api/documents/' + owned._id)
      .set('x-csrf-token', login.body.csrf)
      .expect(403);
    const admin = request.agent(app);
    const adminLogin = await admin
      .post('/api/auth/login')
      .send({ email: 'admin@example.test', password })
      .expect(200);
    await admin
      .delete('/api/documents/' + secret._id)
      .set('x-csrf-token', adminLogin.body.csrf)
      .expect(204);
    assert.ok(await Audit.findOne({ action: 'DOCUMENT_DELETED', entityId: String(secret._id) }));
    assert.equal(await Document.findById(secret._id), null);
  } finally {
    connection.disconnect();
    await mongoose.disconnect();
    await mongo.stop();
  }
});
