import fs from 'node:fs/promises';

export async function visionOcr(file) {
  const content = (await fs.readFile(file)).toString('base64');
  const response = await fetch('https://vision.googleapis.com/v1/images:annotate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': process.env.VISION_API_KEY },
    body: JSON.stringify({
      requests: [{ image: { content }, features: [{ type: 'DOCUMENT_TEXT_DETECTION' }] }],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error('Cloud OCR failed');
  const result = await response.json();
  const text = result.responses?.[0]?.fullTextAnnotation?.text;
  if (!text) throw new Error('Cloud OCR returned no text');
  return text;
}
