import { preprocess } from '../pipeline/preprocess.js';
import { createWorker, PSM } from 'tesseract.js';
import { extractIdentifiers } from './identifiers.js';
import { dateRows, extractDates } from './dates.js';

let workerPromise;
async function getWorker() {
  if (!process.env.TESSDATA_PATH) throw new Error('Configure TESSDATA_PATH in server/.env');
  if (!workerPromise) {
    workerPromise = createWorker('eng', 1, {
      langPath: process.env.TESSDATA_PATH,
      gzip: true,
      cachePath: process.env.TESSDATA_PATH,
    })
      .then(async (worker) => {
        try {
          await worker.setParameters({ user_defined_dpi: '300', preserve_interword_spaces: '1' });
          return worker;
        } catch (error) {
          await worker.terminate();
          throw error;
        }
      })
      .catch((error) => {
        workerPromise = undefined;
        throw error;
      });
  }
  return workerPromise;
}

const readableChars = (text) => (text.match(/[\p{L}\p{N}]/gu) || []).length;
const expectedIdContext =
  /\b(?:roll\s*(?:no|number)|student\s+id|internship|scholarship|b\.?tech|disciplinary|patent)\b/i;

function identifiers(text) {
  const { rollNumbers, patentNumbers } = extractIdentifiers(text);
  return new Set([...rollNumbers, ...patentNumbers]);
}

export async function localImage(buffer) {
  const image = await preprocess(buffer);
  const worker = await getWorker();
  const { data: primary } = await worker.recognize(image);
  const primaryChars = readableChars(primary.text);
  const primaryIds = identifiers(primary.text);
  const missingId = primaryIds.size === 0 && expectedIdContext.test(primary.text.slice(0, 650));
  const primaryDateRows = dateRows(primary.text);
  const missingDate = primaryDateRows.length === 1 && !extractDates(primaryDateRows[0][0]).length;
  if (primary.confidence >= 85 && primaryChars >= 20 && !missingId && !missingDate) {
    return { text: primary.text, confidence: primary.confidence };
  }

  // Adaptive binarization can recover pale ink without using a hard threshold.
  const alternate = await preprocess(buffer, { soften: true });
  const { data: retry } = await worker.recognize(alternate, {
    rotateAuto: true,
    thresholding_method: '2',
    tessedit_pageseg_mode: primaryChars < 20 ? PSM.SPARSE_TEXT : PSM.AUTO,
  });
  const retryChars = readableChars(retry.text);
  const retryIds = identifiers(retry.text);
  const preservesIds = [...primaryIds].every((id) => retryIds.has(id));
  const preserveCoverage = retryChars >= Math.max(1, primaryChars * 0.9);
  const recoveredContent = retryChars >= Math.max(20, primaryChars * 1.2) && retry.confidence >= 65;
  const recoveredId = missingId && retryIds.size > 0 && retry.confidence >= 65;
  const retryDateRows = dateRows(retry.text);
  const primaryDates = primaryDateRows.flatMap(([row]) => extractDates(row));
  const retryDates = retryDateRows.flatMap(([row]) => extractDates(row));
  const preservesDates = primaryDates.every((date) => retryDates.includes(date));
  const chosen =
    preservesIds &&
    preservesDates &&
    ((preserveCoverage && (retry.confidence > primary.confidence + 2 || recoveredContent)) ||
      recoveredId)
      ? retry
      : primary;
  if (
    missingDate &&
    retry.confidence >= 65 &&
    retryDateRows.length === 1 &&
    retryDates.length === 1
  ) {
    const text =
      chosen === primary
        ? primary.text.replace(primaryDateRows[0][0], `Date: ${retryDates[0]}`)
        : retry.text;
    return { text, confidence: chosen.confidence };
  }
  return { text: chosen.text, confidence: chosen.confidence };
}
export async function closeOcr() {
  if (workerPromise) {
    const worker = await workerPromise;
    workerPromise = undefined;
    await worker.terminate();
  }
}
