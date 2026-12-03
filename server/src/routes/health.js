import { connection } from '../config/redis.js';
import express from 'express';
import mongoose from 'mongoose';

const router = express.Router();
router.get('/api/health', async (req, res) => {
  if (process.env.IN_PROCESS_JOBS !== 'true') await connection.ping();
  res.json({ ok: mongoose.connection.readyState === 1 });
});
export default router;
