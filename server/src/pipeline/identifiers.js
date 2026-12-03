const syntheticStudent = /\bSYN[ -]+(?:BT|MT|MBA|PHD|CASE[ -]+STU)[ -]+\d{3,6}\b/gi;
const syntheticPatent = /\bSYN[ -]+PAT[ -]+\d{3,8}\b/gi;
const rollLabel = /^\s*\|?\s*(?:roll\s*(?:no\.?|number)|student\s+id)\b[\s.:;|=-]*(.*)$/i;
const patentLabel =
  /^\s*\|?\s*(?:(patent)(?:\s+(?:application|publication|filing|grant))?|application|publication|filing)\s+(?:ref(?:erence)?|no\.?|number|id)\b[\s.:;|=-]*(.*)$/i;

function normalizeSynthetic(value) {
  return value.toUpperCase().replace(/[ -]+/g, '-');
}

export function extractIdentifiers(text) {
  const normalized = text.normalize('NFKC').replace(/[‐‑‒–—−]/g, '-');
  const rollNumbers = new Set(
    (normalized.match(/\b\d{2}[A-Z]{2,6}\d{3,5}\b/gi) || []).map((value) => value.toUpperCase()),
  );
  const patentNumbers = new Set((normalized.match(syntheticPatent) || []).map(normalizeSynthetic));
  // These namespaces uniquely label the dataset's student IDs, even if OCR loses the field label.
  for (const value of normalized.match(syntheticStudent) || [])
    rollNumbers.add(normalizeSynthetic(value));
  const patentContext =
    patentNumbers.size > 0 || /^\s*\|?\s*patent\b/im.test(normalized.slice(0, 600));
  for (const line of normalized.split(/\r?\n/)) {
    const roll = line.match(rollLabel);
    if (roll) {
      const fragment = roll[1].split('|', 1)[0].trim();
      const spacedRoll = fragment.match(/^\d{2}[ -]+[A-Z]{2,6}[ -]+\d{3,5}\b/i);
      const ordinaryRoll = fragment.match(/^[A-Z0-9][A-Z0-9/-]{3,24}\b/i);
      if (spacedRoll) rollNumbers.add(spacedRoll[0].replace(/[ -]/g, '').toUpperCase());
      else if (
        ordinaryRoll &&
        /\d/.test(ordinaryRoll[0]) &&
        !/^\d{4}-\d{2}-\d{2}$/.test(ordinaryRoll[0])
      ) {
        const value = ordinaryRoll[0].toUpperCase();
        if (!value.startsWith('SYN-')) rollNumbers.add(value);
      }
    }
    const patent = line.match(patentLabel);
    if (patent && (patent[1] || patentContext)) {
      const value = patent[2].match(/^(?:[A-Z]{2}\s*)?\d[A-Z0-9/.-]{4,24}\b/i);
      if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value[0])) {
        patentNumbers.add(value[0].replace(/\s+/g, '').toUpperCase());
      }
    }
  }
  return { rollNumbers: [...rollNumbers], patentNumbers: [...patentNumbers] };
}
