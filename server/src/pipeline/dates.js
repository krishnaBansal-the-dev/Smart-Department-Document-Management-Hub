export function normalizeDate(value) {
  if (!value) return null;
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (d) match = [d[0], d[3], d[2], d[1]];
  }
  if (!match) return null;
  const iso = `${match[1]}-${match[2]}-${match[3]}`;
  const date = new Date(iso + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === iso ? iso : null;
}

export function extractDates(text) {
  return [
    ...new Set(
      [...text.matchAll(/\b(?:\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})\b/g)]
        .map(([value]) => normalizeDate(value))
        .filter(Boolean),
    ),
  ];
}

export function dateRows(text) {
  return [...text.matchAll(/^[ \t|]*(?:document[ \t]+)?date\b[ \t:;|]+[^\r\n]+/gim)];
}
