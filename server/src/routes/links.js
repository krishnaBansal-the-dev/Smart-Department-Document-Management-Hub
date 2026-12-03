import { id } from '../utils/errors.js';
import express from 'express';
import { listLinks, createLink } from '../services/linkService.js';
const router = express.Router();
router.get('/api/documents/:id/links', listLinks);
router.post('/api/documents/:id/links', createLink);
export default router;
