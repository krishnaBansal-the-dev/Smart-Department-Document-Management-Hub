import { extractIdentifiers } from './identifiers.js';
import { extractDates } from './dates.js';
import { classify, classifyWithEmbeddings } from '../pipeline/classify.js';

function parseMetadata(text) {
  const identifiers = extractIdentifiers(text);
  return {
    dates: extractDates(text),
    facultyIds: [
      ...new Set(
        (text.match(/\bFAC[ \t]*[-‐‑‒–—][ \t]*\d{3,8}\b/gi) || []).map((value) =>
          value.toUpperCase().replace(/[ \t]*[-‐‑‒–—][ \t]*/, '-'),
        ),
      ),
    ],
    rollNumbers: identifiers.rollNumbers,
    patentNumbers: identifiers.patentNumbers,
    amounts: text.match(/(?:INR|Rs\.?|\u20B9)\s*[\d,]+(?:\.\d{2})?/g) || [],
    referenceNumbers: [
      ...new Set([
        ...[...text.matchAll(/(?:ref(?:erence)?\.?\s*(?:no\.?)?)[\s:|;]+([A-Z0-9/.-]+)/gi)].map(
          (m) => m[1].replace(/\.$/, ''),
        ),
        ...identifiers.patentNumbers,
      ]),
    ],
    names: extractNames(text),
  };
}

function extractNames(text) {
  const found = new Set();
  const labelPattern =
    /^[ \t|]*(?:student[ \t]+name|faculty[ \t]+name|principal[ \t]+investigator|name|faculty|student|authors?|inven[tl]ors?|applicant|coordinator|supervisor|pi)(?![ \t]+id\b)[ \t:|\-]+([^\n|]+)/gim;
  for (const m of text.matchAll(labelPattern)) {
    const raw = m[1].trim();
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
