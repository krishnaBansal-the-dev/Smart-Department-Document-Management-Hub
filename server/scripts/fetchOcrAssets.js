import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
if (!process.env.TESSDATA_PATH)
  throw new Error('Configure TESSDATA_PATH in server/.env and run npm run ocr:download');
const directory = path.resolve(process.env.TESSDATA_PATH);
await fs.mkdir(directory, { recursive: true });
const response = await fetch('https://tessdata.projectnaptha.com/4.0.0/eng.traineddata.gz');
if (!response.ok) throw new Error('Could not download OCR language data');
await fs.writeFile(
  path.join(directory, 'eng.traineddata.gz'),
  Buffer.from(await response.arrayBuffer()),
);
console.log('Offline OCR language data ready.');
