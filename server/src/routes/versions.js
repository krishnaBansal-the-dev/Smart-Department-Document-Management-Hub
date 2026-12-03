import { id } from '../utils/errors.js';
import { upload } from '../middleware/upload.js';
import { admin } from '../middleware/authorize.js';
import { writers } from '../middleware/authorize.js';
import express from 'express';
import {
  uploadVersion,
  listVersions,
  requestCloudOcr,
  deleteVersion,
} from '../services/versionService.js';
const router = express.Router();
router.post('/api/documents/:id/versions', writers, upload.single('file'), uploadVersion);
router.get('/api/documents/:id/versions', listVersions);
router.post('/api/documents/:id/cloud-ocr/:versionId', admin, requestCloudOcr);
router.delete('/api/documents/:id/versions/:versionId', admin, deleteVersion);
export default router;
