import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { createCanvas } from '@napi-rs/canvas';
import { localImage } from './ocr.js';
const base = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../node_modules/pdfjs-dist',
);
const baseUrl = pathToFileURL(base).href;
export async function read(file, mime) {
  if (mime === 'application/pdf') {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const pdf = await getDocument({
      data: new Uint8Array(await fs.readFile(file)),
      standardFontDataUrl: baseUrl + '/standard_fonts/',
      cMapUrl: baseUrl + '/cmaps/',
      cMapPacked: true,
      useSystemFonts: true,
    }).promise;
    try {
      if (pdf.numPages > 50) throw new Error('PDF exceeds 50-page limit');
      const text = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const digital = content.items.map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join('');
        if (digital.replace(/\s/g, '').length >= 20) {
          text.push({ text: digital, confidence: 100 });
          continue;
        }
        const original = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: Math.min(2, 2200 / Math.max(original.width, original.height)),
        });
        const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        text.push(await localImage(canvas.toBuffer('image/png')));
        page.cleanup?.();
      }
      return combine(text);
    } finally {
      if (typeof pdf?.destroy === 'function') await pdf.destroy();
    }
  }
  const metadata = await sharp(file).metadata();
  if ((metadata.pages || 1) > 50) throw new Error('Image exceeds 50-page limit');
  const pages = [];
  for (let i = 0; i < (metadata.pages || 1); i++)
    pages.push(await localImage(await sharp(file, { page: i }).autoOrient().png().toBuffer()));
  return combine(pages);
}

function combine(pages) {
  return {
    text: pages.map((p) => p.text).join('\n\n'),
    confidence: pages.length ? Math.min(...pages.map((p) => p.confidence)) : 0,
    pageCount: pages.length,
  };
}
