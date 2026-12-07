import assert from 'node:assert/strict';
import test from 'node:test';
import { canSeedDev } from './seed-guard.ts';

test('permite desarrollo con cada dirección local exacta', () => {
  for (const host of ['localhost', '127.0.0.1', '::1']) {
    assert.equal(canSeedDev('development', host), true);
  }
});

test('rechaza entornos distintos de development y hosts fuera de la lista', () => {
  for (const env of [undefined, 'production', 'test', 'Development']) {
    assert.equal(canSeedDev(env, 'localhost'), false);
  }
  for (const host of [undefined, '', 'LOCALHOST', 'localhost.example.test', '127.0.0.2', ' localhost']) {
    assert.equal(canSeedDev('development', host), false);
  }
});
