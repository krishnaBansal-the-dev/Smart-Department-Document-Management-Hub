import { preprocess } from '../pipeline/preprocess.js';
import { createWorker } from 'tesseract.js';

let worker;
async function getWorker() {
  if (!process.env.TESSDATA_PATH) throw new Error('Configure TESSDATA_PATH in server/.env');
  if (!worker) {
    const w = await createWorker('eng', 1, {
      langPath: process.env.TESSDATA_PATH,
      gzip: true,
      cachePath: process.env.TESSDATA_PATH,
    });
    await w.setParameters({
      user_defined_dpi: '300',
      preserve_interword_spaces: '1',
    });
    worker = w;
  }
  return worker;
}
export async function localImage(buffer) {
  const image = await preprocess(buffer);
  const result = await (await getWorker()).recognize(image);
  return { text: result.data.text, confidence: result.data.confidence };
}
export async function closeOcr() {
  if (worker) {
    await worker.terminate();
    worker = undefined;
  }
}
