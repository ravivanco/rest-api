import assert from 'node:assert/strict';
import { test } from 'node:test';
import { idPerfilParaListarAlimentos, puedeVerAlimento } from './foods/policy/food-visibility.ts';

test('visibilidad y filtro de alimentos según el usuario', () => {
  const personalizado = { id_perfil: 7 };
  const comun = { id_perfil: null };
  const dueno = { role: 'paciente', id_perfil: 7 } as const;
  const otroPaciente = { role: 'paciente', id_perfil: 8 } as const;
  const nutricionista = { role: 'nutricionista', id_perfil: null } as const;
  const administrador = { role: 'administrador', id_perfil: null } as const;

  assert.equal(puedeVerAlimento(otroPaciente, personalizado), false);
  assert.equal(puedeVerAlimento(undefined, personalizado), false);
  for (const user of [dueno, nutricionista, administrador]) {
    assert.equal(puedeVerAlimento(user, personalizado), true);
  }
  for (const user of [undefined, dueno, otroPaciente, nutricionista, administrador]) {
    assert.equal(puedeVerAlimento(user, comun), true);
  }

  assert.equal(idPerfilParaListarAlimentos(dueno, '8'), 7);
  assert.equal(idPerfilParaListarAlimentos({ ...dueno, id_perfil: null }, '8'), undefined);
  assert.equal(idPerfilParaListarAlimentos(nutricionista, '8'), 8);
  assert.equal(idPerfilParaListarAlimentos(administrador, '8'), 8);
  assert.equal(idPerfilParaListarAlimentos(administrador, undefined), undefined);
  assert.equal(idPerfilParaListarAlimentos(undefined, '8'), undefined);
});
