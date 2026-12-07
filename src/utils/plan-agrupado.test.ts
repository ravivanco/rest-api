import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agruparPlan, seleccionarEjerciciosDelDia } from './plan-agrupado.ts';

test('agrupa filas ordenadas sin mezclar los días ni perder los grupos vacíos', () => {
  const semana1 = { id_semana: 9, numero: 1 };
  const semana2 = { id_semana: 4, numero: 2 };
  const dia1 = { id_semana: 9, id_dia_plan: 31, fecha: '2026-12-01' };
  const dia2 = { id_semana: 9, id_dia_plan: 25, fecha: '2026-12-02' };
  const dia3 = { id_semana: 4, id_dia_plan: 11, fecha: '2026-12-08' };
  const menu1 = { id_dia_plan: 31, orden: 1 };
  const menu2 = { id_dia_plan: 31, orden: 2 };
  const menu3 = { id_dia_plan: 11, orden: 1 };
  const ejercicio1 = { id_dia_plan: 31, nombre: 'Abdominales' };
  const ejercicio2 = { id_dia_plan: 31, nombre: 'Sentadillas' };
  const ejercicio3 = { id_dia_plan: 11, nombre: 'Zancadas' };

  assert.deepEqual(
    agruparPlan(
      [semana1, semana2],
      [dia3, dia1, dia2],
      [menu3, menu1, menu2],
      [ejercicio3, ejercicio1, ejercicio2],
    ),
    [
      { semana: semana1, dias: [
        { dia: dia1, menus: [menu1, menu2], ejercicios: [ejercicio1, ejercicio2] },
        { dia: dia2, menus: [], ejercicios: [] },
      ] },
      { semana: semana2, dias: [
        { dia: dia3, menus: [menu3], ejercicios: [ejercicio3] },
      ] },
    ],
  );
});

test('baraja de forma reproducible y selecciona hasta 60 minutos', () => {
  const largo = { duracion_min: 45 };
  const corto1 = { duracion_min: 25 };
  const corto2 = { duracion_min: 35 };
  const catalogo = [largo, corto1, corto2];

  assert.deepEqual(seleccionarEjerciciosDelDia(catalogo, () => 0), [corto1, corto2]);
  assert.deepEqual(seleccionarEjerciciosDelDia(catalogo, () => 0.99), [largo]);
  assert.deepEqual(catalogo, [largo, corto1, corto2]);
});

test('elige el primero tras barajar si todos superan los 60 minutos', () => {
  const primero = { duracion_min: 61 };
  const segundo = { duracion_min: 70 };
  assert.deepEqual(seleccionarEjerciciosDelDia([primero, segundo], () => 0), [segundo]);
  assert.deepEqual(seleccionarEjerciciosDelDia([], () => 0), []);
});
