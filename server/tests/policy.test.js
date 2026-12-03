import test from 'node:test';
import assert from 'node:assert/strict';
import { canRead } from '../src/services/accessFilter.js';
import { normalizeDate } from '../src/pipeline/dates.js';
import { csvCell } from '../src/utils/csv.js';
import { extract, redactSensitive } from '../src/pipeline/extract.js';
const student = { _id: 'a', role: 'Student' };
const doc = { category: 'internship', status: 'published', verified: true, studentIds: ['a'] };
test('student requires ownership, publication, approved category and verification', () => {
  assert.equal(canRead(student, doc), true);
  for (const change of [
    { studentIds: ['b'] },
    { verified: false },
    { status: 'restricted' },
    { status: 'archived' },
    { category: 'ufm' },
    { category: 'grant' },
  ])
    assert.equal(canRead(student, { ...doc, ...change }), false);
});
test('staff and viewer cannot read sensitive records', () => {
  for (const role of ['Staff', 'Faculty', 'Viewer', 'Student'])
    assert.equal(canRead({ _id: 'a', role }, { ...doc, category: 'faculty-evaluation' }), false);
});
test('calendar dates reject impossible values', () => {
  assert.equal(normalizeDate('14/08/2025'), '2025-08-14');
  assert.equal(normalizeDate('31/02/2025'), null);
  assert.equal(normalizeDate('29/02/2024'), '2024-02-29');
});
test('CSV escapes quotes and formula prefixes', () => {
  assert.equal(csvCell('a"b'), '"a""b"');
  assert.ok(csvCell('=1+1').startsWith('"\''));
});
test('redactSensitive masks Aadhaar and phone numbers and extract parses INR amounts', () => {
  const masked = redactSensitive('Aadhaar 1234 5678 9012 and Phone +91 9876543210');
  assert.ok(!masked.includes('1234 5678 9012'));
  assert.ok(!masked.includes('9876543210'));
  assert.ok(masked.includes('XXXX XXXX XXXX'));
  const parsed = extract('Sanction Letter\nAmount: ₹ 14,50,000\nDate: 14/08/2025');
  assert.equal(parsed.category, 'grant');
  assert.deepEqual(parsed.metadata.dates, ['2025-08-14']);
  assert.ok(parsed.metadata.amounts.some((a) => a.includes('14,50,000')));
});
