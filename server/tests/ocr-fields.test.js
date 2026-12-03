import assert from 'node:assert/strict';
import test from 'node:test';
import { extract } from '../src/pipeline/extract.js';

test('student IDs survive the scan layouts in student records', () => {
  const text = `| Student ID | SYN - MBA-001 |
Student | Example Student (SYN-BT–002)
Student ID: SYN-CASE-STU-003
BTech scholar: Example Student (SYN-BT-002)
MTech scholar: SYN-MT-003
PhD scholar: SYN-PHD-004
Roll No.: 24-ME-0134
Roll No.: 781092
Faculty: Example Name (FAC-001)
Project reference: PRJ-001
Date: 2024-09-01`;
  assert.deepEqual(extract(text).metadata.rollNumbers, [
    'SYN-MBA-001',
    'SYN-BT-002',
    'SYN-CASE-STU-003',
    'SYN-MT-003',
    'SYN-PHD-004',
    '24ME0134',
    '781092',
  ]);
});

test('patent applications are exposed separately and remain searchable as references', () => {
  const text = `Patent disclosure: Improved test apparatus
Application reference: SYN—PAT–001
Patent Publication No.: WO 2024/123456
Project reference: PRJ-001`;
  const { category, metadata } = extract(text);
  assert.equal(category, 'patent');
  assert.deepEqual(metadata.patentNumbers, ['SYN-PAT-001', 'WO2024/123456']);
  for (const value of ['SYN-PAT-001', 'WO2024/123456', 'PRJ-001']) {
    assert.ok(metadata.referenceNumbers.includes(value));
  }
});

test('unrelated application numbers and dates do not become patent or roll identifiers', () => {
  const text = `Scholarship award record
Application No: 20241234567
Roll No: 2024-09-01
The project discusses a patent in a footnote.`;
  const { metadata } = extract(text);
  assert.deepEqual(metadata.rollNumbers, []);
  assert.deepEqual(metadata.patentNumbers, []);
});
