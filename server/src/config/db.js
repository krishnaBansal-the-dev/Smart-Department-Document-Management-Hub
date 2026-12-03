import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from './env.js';

export async function connectDatabase() {
  try {
    return await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 3000 });
  } catch (error) {
    if (process.env.NODE_ENV === 'production') throw error;
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const serverDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const mongo = await MongoMemoryServer.create({
      binary: { downloadDir: path.join(serverDirectory, 'node_modules/.cache/mongodb') },
    });
    console.warn('Local MongoDB not reachable; started in-memory MongoDB for development.');
    return mongoose.connect(mongo.getUri());
  }
}
