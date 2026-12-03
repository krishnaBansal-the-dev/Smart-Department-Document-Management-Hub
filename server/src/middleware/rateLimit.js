import rateLimit from 'express-rate-limit';
export const apiLimit = rateLimit({ windowMs: 60000, limit: 300 });
export const loginLimit = rateLimit({ windowMs: 900000, limit: 20 });
