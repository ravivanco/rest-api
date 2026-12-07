import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { rolPermitido } from '../middlewares/role-policy.ts';
import { ROLES_GENERADOR_RECETAS } from './recipe-generator/routes/recipe-generator.roles.ts';

test('los tres POST del generador requieren rol de nutricionista o administrador', () => {
  assert.equal(rolPermitido('paciente', ROLES_GENERADOR_RECETAS), false);
  assert.equal(rolPermitido('nutricionista', ROLES_GENERADOR_RECETAS), true);
  assert.equal(rolPermitido('administrador', ROLES_GENERADOR_RECETAS), true);

  const router = readFileSync(
    new URL('./recipe-generator/routes/recipe-generator.routes.ts', import.meta.url),
    'utf8',
  );
  for (const ruta of ['generate', 'generate-generic', 'generate-week']) {
    assert.match(router, new RegExp(
      `recipeGeneratorRouter\\.post\\(\\s*'/${ruta}',\\s*authenticate,\\s*` +
      'requireRole\\(\\.\\.\\.ROLES_GENERADOR_RECETAS\\),',
    ));
  }
});
