import express from 'express';
import { searchDocuments } from '../services/searchService.js';
const router = express.Router();
router.get('/api/search', searchDocuments);
export default router;
