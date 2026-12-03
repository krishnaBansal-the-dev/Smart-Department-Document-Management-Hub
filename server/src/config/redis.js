import { config } from '../config/env.js';
import IORedis from 'ioredis';

export const connection = new IORedis(config.redis, {
  maxRetriesPerRequest: null,
  lazyConnect: true,
});
