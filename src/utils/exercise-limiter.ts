import { pool } from '@database/pool';
import { seleccionarEjerciciosDelDia } from './plan-agrupado';

/**
 * Limita una lista de ejercicios a una duración total máxima de 60 minutos.
 * Prioriza mantener los ejercicios completados en el listado para conservar el seguimiento del paciente,
 * y luego agrega los demás hasta alcanzar el límite diario de 60 minutos.
 */
export function limitExercisesTo60Minutes<T extends { duracion_min?: number; completado?: boolean; id_seguimiento_ejercicio?: any }>(
  exercises: T[]
): { limited: T[]; totalDuration: number } {
  let totalDuration = 0;
  const limited: T[] = [];

  // Clasificar completados (para preservar el registro del usuario)
  const completed = exercises.filter(
    e => e.completado === true || (e.id_seguimiento_ejercicio && e.completado !== false)
  );
  const other = exercises.filter(e => !completed.includes(e));

  for (const e of completed) {
    const dur = e.duracion_min || 0;
    if (totalDuration + dur <= 60) {
      limited.push(e);
      totalDuration += dur;
    }
  }

  for (const e of other) {
    const dur = e.duracion_min || 0;
    if (totalDuration + dur <= 60) {
      limited.push(e);
      totalDuration += dur;
    }
  }

  return { limited, totalDuration };
}

async function obtenerCatalogoDeEjercicios(perfilId: number) {
  const sportRes = await pool.query<{ deporte: string }>(
    `SELECT deporte FROM actividades_fisicas_intereses WHERE id_perfil = $1 LIMIT 1`,
    [perfilId]
  );
  const deporte = sportRes.rows[0]?.deporte || 'gimnasio';

  const exercisesRes = await pool.query<{
    id_ejercicio: number;
    nombre: string;
    duracion_min: number;
    intensidad: string;
    categoria: string;
    descripcion: string;
  }>(
    `SELECT id_ejercicio, nombre, duracion_min, intensidad, categoria, descripcion
     FROM   ejercicios
     WHERE  deporte = $1 AND activo = true`,
    [deporte]
  );

  return exercisesRes.rows;
}

/**
 * Asegura que existan ejercicios programados para un día específico del plan de un paciente.
 * Si no existen, los autogenera de forma variada a partir del catálogo de ejercicios de su deporte de interés,
 * limitando el total a un máximo de 60 minutos, y los guarda en la base de datos para mantener consistencia.
 */
export async function ensureDailyExercisesExist(perfilId: number, idDiaPlan: number): Promise<any[]> {
  // 1. Verificar si ya existen ejercicios programados para este día
  const checkRes = await pool.query(
    `SELECT ed.id_ejercicio_diario,
            ed.id_ejercicio,
            e.nombre       AS nombre_ejercicio,
            e.duracion_min,
            e.intensidad,
            e.categoria,
            e.descripcion  AS descripcion_ejercicio
     FROM   ejercicios_diarios ed
     JOIN   ejercicios          e ON e.id_ejercicio = ed.id_ejercicio
     WHERE  ed.id_dia_plan = $1
     ORDER  BY e.nombre ASC`,
    [idDiaPlan]
  );

  if (checkRes.rows.length > 0) {
    return checkRes.rows;
  }

  const catalogo = await obtenerCatalogoDeEjercicios(perfilId);
  const seleccionados = seleccionarEjerciciosDelDia(catalogo);

  // 6. Insertar los ejercicios seleccionados en la base de datos
  const insertedRows: any[] = [];
  for (const ex of seleccionados) {
    const insertRes = await pool.query(
      `INSERT INTO ejercicios_diarios (id_dia_plan, id_ejercicio)
       VALUES ($1, $2)
       ON CONFLICT (id_dia_plan, id_ejercicio) DO NOTHING
       RETURNING *`,
      [idDiaPlan, ex.id_ejercicio]
    );

    if (insertRes.rows[0]) {
      insertedRows.push({
        id_ejercicio_diario: insertRes.rows[0].id_ejercicio_diario,
        id_ejercicio: ex.id_ejercicio,
        nombre_ejercicio: ex.nombre,
        duracion_min: ex.duracion_min,
        intensidad: ex.intensidad,
        categoria: ex.categoria,
        descripcion_ejercicio: ex.descripcion
      });
    }
  }

  return insertedRows;
}

export async function ensureDailyExercisesForDays(
  perfilId: number,
  dias: Array<{ id_dia_plan: number; ejercicios: any[] }>,
): Promise<Map<number, any[]>> {
  const ejerciciosPorDia = new Map(dias.map(dia => [dia.id_dia_plan, dia.ejercicios]));
  const idsVacios = dias.filter(dia => dia.ejercicios.length === 0).map(dia => dia.id_dia_plan);
  if (idsVacios.length === 0) return ejerciciosPorDia;

  const catalogo = await obtenerCatalogoDeEjercicios(perfilId);
  if (catalogo.length === 0) return ejerciciosPorDia;

  const idsDias: number[] = [];
  const idsEjercicios: number[] = [];
  for (const idDia of idsVacios) {
    for (const ejercicio of seleccionarEjerciciosDelDia(catalogo)) {
      idsDias.push(idDia);
      idsEjercicios.push(ejercicio.id_ejercicio);
    }
  }

  await pool.query(
    `INSERT INTO ejercicios_diarios (id_dia_plan, id_ejercicio)
     SELECT * FROM unnest($1::int[], $2::int[])
     ON CONFLICT (id_dia_plan, id_ejercicio) DO NOTHING`,
    [idsDias, idsEjercicios],
  );

  const { rows } = await pool.query(
    `SELECT ed.id_dia_plan,
            ed.id_ejercicio_diario,
            ed.id_ejercicio,
            e.nombre       AS nombre_ejercicio,
            e.duracion_min,
            e.intensidad,
            e.categoria,
            e.descripcion  AS descripcion_ejercicio
     FROM   ejercicios_diarios ed
     JOIN   ejercicios          e ON e.id_ejercicio = ed.id_ejercicio
     WHERE  ed.id_dia_plan = ANY($1::int[])
     ORDER  BY ed.id_dia_plan, e.nombre`,
    [idsVacios],
  );
  for (const idDia of idsVacios) ejerciciosPorDia.set(idDia, []);
  for (const { id_dia_plan, ...ejercicio } of rows) {
    ejerciciosPorDia.get(id_dia_plan)?.push(ejercicio);
  }

  return ejerciciosPorDia;
}
