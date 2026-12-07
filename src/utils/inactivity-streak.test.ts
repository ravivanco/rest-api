import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateInactivityStreak } from './inactivity-streak.ts';

const evaluationDate = '2026-12-07';

test('sin filas, devuelve cero y la fecha de evaluación', () => {
  assert.deepEqual(calculateInactivityStreak([], evaluationDate), {
    days: 0,
    startDate: evaluationDate,
  });
});

test('si el primer día tiene registros, la racha es cero', () => {
  const rows = [
    { fecha: evaluationDate, registros: 1 },
    { fecha: '2026-12-06', registros: 0 },
  ];
  assert.deepEqual(calculateInactivityStreak(rows, evaluationDate), {
    days: 0,
    startDate: evaluationDate,
  });
});

test('cuenta dos días sin registros y devuelve la fecha del más antiguo', () => {
  const rows = [
    { fecha: evaluationDate, registros: 0 },
    { fecha: '2026-12-06', registros: 0 },
    { fecha: '2026-12-05', registros: 1 },
  ];
  assert.deepEqual(calculateInactivityStreak(rows, evaluationDate), {
    days: 2,
    startDate: '2026-12-06',
  });
});

test('cuenta toda la racha si llega hasta la última fila', () => {
  const rows = [
    { fecha: evaluationDate, registros: 0 },
    { fecha: '2026-12-06', registros: 0 },
    { fecha: '2026-12-05', registros: 0 },
  ];
  assert.deepEqual(calculateInactivityStreak(rows, evaluationDate), {
    days: 3,
    startDate: '2026-12-05',
  });
});
