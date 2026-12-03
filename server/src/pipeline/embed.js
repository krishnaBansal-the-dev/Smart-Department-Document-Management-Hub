import path from 'node:path';
let model;
export async function embed(text) {
  if (!model) {
    const { pipeline, env } = await import('@huggingface/transformers');
    if (!process.env.EMBEDDING_MODEL || !process.env.EMBEDDING_CACHE_DIR)
      throw new Error('Configure EMBEDDING_MODEL and EMBEDDING_CACHE_DIR in server/.env');
    env.cacheDir = path.resolve(process.env.EMBEDDING_CACHE_DIR);
    env.allowRemoteModels = process.env.ALLOW_MODEL_DOWNLOAD === 'true';
    model = pipeline('feature-extraction', process.env.EMBEDDING_MODEL, { dtype: 'q8' });
  }
  try {
    const result = await (await model)(text, { pooling: 'mean', normalize: true });
    return Array.from(result.data);
  } catch (error) {
    model = undefined;
    throw Object.assign(
      new Error('Semantic model unavailable. Run npm run model:download in server, then retry.'),
      { status: 503 },
    );
  }
}
export function cosine(a, b) {
  return a.reduce((sum, value, i) => sum + value * (b[i] || 0), 0);
}
