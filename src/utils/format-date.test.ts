import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate } from './format-date.ts';

test('conserva la fecha de un Date de PostgreSQL a medianoche UTC', () => {
  assert.equal(formatDate(new Date('2026-12-07T00:00:00Z')), '2026-12-07');
});

test('conserva una fecha YYYY-MM-DD', () => {
  assert.equal(formatDate('2026-12-07'), '2026-12-07');
});
