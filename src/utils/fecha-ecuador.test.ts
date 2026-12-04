import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoyEcuador, ayerEcuador } from './fecha-ecuador.ts';

test('21:00 en Ecuador (02:00 UTC del día siguiente) sigue siendo el mismo día', () => {
  const ahora = new Date('2026-12-04T02:00:00Z');
  assert.equal(hoyEcuador(ahora), '2026-12-03');
  assert.equal(ayerEcuador(ahora), '2026-12-02');
});

test('23:59 en Ecuador sigue siendo el mismo día y 00:00 ya es el siguiente', () => {
  assert.equal(hoyEcuador(new Date('2026-12-04T04:59:59Z')), '2026-12-03');
  assert.equal(hoyEcuador(new Date('2026-12-04T05:00:00Z')), '2026-12-04');
});

test('cambio de año', () => {
  assert.equal(hoyEcuador(new Date('2027-01-01T03:00:00Z')), '2026-12-31');
});
