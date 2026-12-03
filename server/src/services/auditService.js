import { createHash } from 'node:crypto';
import { Audit } from '../models/AuditLog.js';
function digest(row) {
  return createHash('sha256')
    .update(
      JSON.stringify([
        row.sequence,
        row.prevHash,
        row.actorId,
        row.actorName,
        row.action,
        row.entityId,
        row.details,
      ]),
    )
    .digest('hex');
}
export async function audit(user, action, entityId, details = {}) {
  await Audit.init();
  for (let attempt = 0; attempt < 30; attempt++) {
    const previous = await Audit.findOne({ sequence: { $exists: true } })
      .sort({ sequence: -1 })
      .lean();
    const row = {
      sequence: (previous?.sequence || 0) + 1,
      prevHash: previous?.rowHash || 'GENESIS',
      actorId: String(user?._id || 'worker'),
      actorName: user?.name || 'Worker',
      action,
      entityId: String(entityId),
      details: JSON.parse(JSON.stringify(details)),
    };
    row.rowHash = digest(row);
    try {
      return await Audit.create(row);
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  throw new Error('Audit chain busy; retry the action');
}
export async function verifyAudit() {
  let previous = 'GENESIS',
    sequence = 0;
  for await (const row of Audit.find({ sequence: { $exists: true } })
    .sort({ sequence: 1 })
    .lean()
    .cursor()) {
    sequence++;
    if (row.sequence !== sequence || row.prevHash !== previous || row.rowHash !== digest(row))
      return { valid: false, checked: sequence, brokenAt: row._id };
    previous = row.rowHash;
  }
  return {
    valid: true,
    checked: sequence,
    legacy: await Audit.countDocuments({ sequence: { $exists: false } }),
    head: previous,
  };
}
