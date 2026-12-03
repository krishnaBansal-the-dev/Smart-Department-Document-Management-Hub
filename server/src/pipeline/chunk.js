export function chunk(text) {
  const words = text.split(/\s+/);
  const chunks = [];
  for (let start = 0; start < words.length; start += 220)
    chunks.push(words.slice(start, start + 260).join(' '));
  return chunks;
}
