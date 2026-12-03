import { connection } from '../config/redis.js';
import { Queue } from 'bullmq';
let queue;
const inlineJobs = new Map();
let pending = Promise.resolve();
const inlineQueue = {
  async getJob(id) {
    return inlineJobs.get(id);
  },
  async add(name, data, options) {
    const job = {
      id: options.jobId,
      data,
      updateProgress: async () => {},
      remove: async () => inlineJobs.delete(options.jobId),
    };
    inlineJobs.set(job.id, job);
    pending = pending
      .then(async () => {
        const { processJob } = await import('../pipeline/index.js');
        await processJob(job);
      })
      .catch((error) => console.error('Local OCR job failed:', error.message));
    return job;
  },
};
export function getQueue() {
  if (process.env.IN_PROCESS_JOBS === 'true' && process.env.NODE_ENV !== 'production')
    return inlineQueue;
  queue ||= new Queue('documents', { connection });
  return queue;
}
