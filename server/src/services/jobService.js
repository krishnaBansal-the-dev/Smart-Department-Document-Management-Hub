import { getQueue } from '../queue/queues.js';

export async function enqueue(version) {
  await getQueue().add(
    'ocr',
    { versionId: String(version._id) },
    {
      jobId: String(version._id),
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    },
  );
}
