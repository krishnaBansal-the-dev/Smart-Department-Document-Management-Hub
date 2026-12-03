export async function sendProgress(job, progress) {
  if (job?.updateProgress) await job.updateProgress(progress);
}
