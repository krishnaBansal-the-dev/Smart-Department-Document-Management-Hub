import path from 'node:path';
export const config = {
  mongo: process.env.MONGO_URI,
  redis: process.env.REDIS_URL,
  storage: path.resolve(process.env.UPLOAD_DIR || '.'),
  origin: process.env.APP_ORIGIN,
  production: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT),
  host: process.env.HOST,
};
export function validateConfig() {
  const required = [
    'MONGO_URI',
    'REDIS_URL',
    'UPLOAD_DIR',
    'APP_ORIGIN',
    'PORT',
    'HOST',
    'TESSDATA_PATH',
    'EMBEDDING_MODEL',
    'EMBEDDING_CACHE_DIR',
  ];
  const missing = required.filter((key) => !process.env[key]?.trim());
  if (missing.length)
    throw new Error(
      'Missing environment settings: ' + missing.join(', ') + '. Configure server/.env.',
    );
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535)
    throw new Error('PORT must be between 1 and 65535');
  const origin = new URL(config.origin);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.origin !== config.origin)
    throw new Error('APP_ORIGIN must be an HTTP(S) origin without a trailing slash');
}
