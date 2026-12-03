import fs from 'node:fs/promises';
import path from 'node:path';

/** Run cloud OCR via OCR.space (or Google Cloud Vision for AIza... keys). */
export async function visionOcr(file) {
  const apiKey = process.env.VISION_API_KEY;
  const buffer = await fs.readFile(file);

  if (apiKey?.startsWith('AIza')) {
    const response = await fetch('https://vision.googleapis.com/v1/images:annotate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey },
      body: JSON.stringify({
        requests: [
          {
            image: { content: buffer.toString('base64') },
            features: [{ type: 'DOCUMENT_TEXT_DETECTION' }],
          },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error('Cloud OCR failed');
    const result = await response.json();
    const text = result.responses?.[0]?.fullTextAnnotation?.text;
    if (!text) throw new Error('Cloud OCR returned no text');
    return text;
  }

  const form = new FormData();
  form.append('file', new Blob([buffer]), path.basename(file));
  form.append('language', 'eng');
  form.append('isOverlayRequired', 'false');

  const response = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    headers: { apikey: apiKey },
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error('Cloud OCR failed');
  const result = await response.json();
  if (result.IsErroredOnProcessing) throw new Error('Cloud OCR failed');
  const text = result.ParsedResults?.map((r) => r.ParsedText || '').join('\n').trim();
  if (!text) throw new Error('Cloud OCR returned no text');
  return text;
}
