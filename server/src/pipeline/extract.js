import { normalizeDate } from '../pipeline/dates.js';
import { classify, classifyWithEmbeddings } from '../pipeline/classify.js';

function parseMetadata(text) {
  const dates = [...text.matchAll(/\b(?:\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})\b/g)]
    .map((m) => normalizeDate(m[0]))
    .filter(Boolean);
  return {
    dates: [...new Set(dates)],
    rollNumbers: [...new Set(text.match(/\b\d{2}[A-Z]{2,6}\d{3,5}\b/g) || [])],
    amounts: text.match(/(?:INR|Rs\.?|\u20B9)\s*[\d,]+(?:\.\d{2})?/g) || [],
    referenceNumbers: [
      ...text.matchAll(/(?:ref(?:erence)?\.?\s*(?:no\.?)?)[\s:|]+([A-Z0-9/.-]+)/gi),
    ].map((m) => m[1]),
    names: extractNames(text),
  };
}

function extractNames(text) {
  const found = new Set();
  const labelPattern =
    /^(?:student\s+name|faculty\s+name|principal\s+investigator|name|faculty|student|authors?|inventors?|applicant|coordinator|supervisor|pi)(?!\s+id\b)\s*[:|\-]?\s+([^\n|]+)/gim;
  for (const m of text.matchAll(labelPattern)) {
    const raw = m[1].replace(/\|.*$/, '').trim();
    for (const part of raw.split(/[;,]/)) {
      const cleaned = part
        .replace(/[\(\[\{][^)\]\}]*[\)\]\}]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (
        cleaned.length >= 2 &&
        cleaned.length <= 80 &&
        /[a-zA-Z]{2,}/.test(cleaned) &&
        !/^(?:id\b|syn-|grant\b)/i.test(cleaned)
      ) {
        found.add(cleaned);
      }
    }
  }
  for (const m of text.matchAll(/\b(?:Dr|Prof)\.\s+[A-Z][a-zA-Z.]+(?:\s+[A-Z][a-zA-Z.]+){0,3}/g)) {
    found.add(m[0].trim());
  }
  return [...found];
}

export function redactSensitive(text) {
  if (!text) return text;
  return text
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, 'XXXX XXXX XXXX')
    .replace(/\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g, 'XXXXXXXXXX');
}

export function extract(text) {
  return {
    category: classify(text),
    metadata: parseMetadata(text),
  };
}

export async function extractAsync(text) {
  const result = await classifyWithEmbeddings(text);
  return {
    category: result.category,
    classificationConfidence: result.confidence,
    classificationMethod: result.method,
    metadata: parseMetadata(text),
  };
}
