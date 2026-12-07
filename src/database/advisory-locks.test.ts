import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ADVISORY_LOCKS } from './advisory-locks.ts';

test('los espacios de bloqueo son enteros distintos', () => {
  const espacios = Object.values(ADVISORY_LOCKS);
  assert.ok(espacios.every(Number.isInteger));
  assert.equal(new Set(espacios).size, espacios.length);
});
