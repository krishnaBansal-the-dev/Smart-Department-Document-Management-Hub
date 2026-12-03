import { fail } from '../utils/errors.js';
import { accept } from '../services/storageService.js';
import { upload } from '../middleware/upload.js';
import { writers } from '../middleware/authorize.js';
import express from 'express';

const router = express.Router();
router.post('/api/uploads', writers, upload.array('files', 10), async (req, res) => {
  if (!req.files?.length) throw fail(400, 'Upload files using multipart field files');
  const results = [];
  for (const file of req.files) {
    try {
      results.push({ filename: file.originalname, ...(await accept(req, file)) });
    } catch (error) {
      results.push({ filename: file.originalname, error: error.message });
    }
  }
  res.status(202).json(results);
});
export default router;
