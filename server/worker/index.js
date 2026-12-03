import mongoose from 'mongoose';
import { validateConfig } from '../src/config/env.js';
import { Worker } from 'bullmq';
import { connectDatabase } from '../src/config/db.js';
import { connection } from '../src/config/redis.js';
import { enqueue } from '../src/services/jobService.js';
import { Version } from '../src/models/Version.js';
import { processJob } from '../src/pipeline/index.js';
import { closeOcr } from '../src/pipeline/ocr.js';
validateConfig();
await connectDatabase();
const worker = new Worker('documents', processJob, { connection, concurrency: 1 });
worker.on('failed', (job, error) => console.error('OCR failed', job?.id, error.message));
// Recover uploads persisted before a queue submission failed.
for await (const v of Version.find({ state: 'queued' }).cursor()) await enqueue(v);
process.on('SIGTERM', async () => {
  await worker.close();
  await closeOcr();
  await connection.quit();
  await mongoose.disconnect();
  process.exit(0);
});
