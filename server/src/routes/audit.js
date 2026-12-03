import { audit } from '../services/auditService.js';
import { csvCell } from '../utils/csv.js';
import { admin } from '../middleware/authorize.js';
import { Audit } from '../models/AuditLog.js';
import express from 'express';

const router = express.Router();
router.get('/api/audit', admin, async (req, res) => {
  const rows = await Audit.find(
    req.query.documentId ? { entityId: String(req.query.documentId) } : {},
  )
    .sort({ createdAt: -1 })
    .limit(1000);
  if (req.query.format === 'csv')
    res
      .type('text/csv')
      .attachment('audit.csv')
      .send(
        [
          'time,actor,action,entity,details',
          ...rows.map((r) =>
            [
              r.createdAt.toISOString(),
              r.actorName,
              r.action,
              r.entityId,
              JSON.stringify(r.details),
            ]
              .map(csvCell)
              .join(','),
          ),
        ].join('\r\n'),
      );
  else res.json(rows);
});
export default router;
