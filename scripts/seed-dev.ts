import pg from 'pg';
import bcrypt from 'bcryptjs';
import { canSeedDev } from './seed-guard.ts';

const { NODE_ENV, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
if (!canSeedDev(NODE_ENV, DB_HOST)) {
  console.error('seed:dev requiere NODE_ENV=development y DB_HOST=localhost, 127.0.0.1 o ::1.');
  process.exit(1);
}

const rounds = Number(process.env.BCRYPT_SALT_ROUNDS || '12');
if (!Number.isInteger(rounds) || rounds < 4 || rounds > 31) {
  console.error('BCRYPT_SALT_ROUNDS debe ser un entero entre 4 y 31.');
  process.exit(1);
}

const domain = process.env.INSTITUTIONAL_DOMAIN?.trim().toLowerCase() || 'example.test';
const prefix = '[seed-dev]';
const target = 2000;
const days = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const meals = [
  { name: 'desayuno', start: '07:00', end: '09:00', order: 1, dish: 'Avena con fruta', kcal: 500 },
  { name: 'almuerzo', start: '12:00', end: '14:00', order: 3, dish: 'Pollo con arroz', kcal: 800 },
  { name: 'cena', start: '19:00', end: '21:00', order: 5, dish: 'Tortilla con ensalada', kcal: 700 },
];

async function seed() {
  const client = new pg.Client({
    host: DB_HOST,
    port: Number(DB_PORT || '5432'),
    database: DB_NAME || 'dk_fitt_db',
    user: DB_USER || 'postgres',
    password: DB_PASSWORD ?? '',
  });

  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(6731, 1)');

    const id = async (sql: string, params: unknown[]) =>
      (await client.query<{ id: number }>(sql, params)).rows[0]?.id;

    const ensure = async (
      select: string, search: unknown[], insert: string, values: unknown[],
    ): Promise<number> => {
      const rowId = (await id(select, search)) ?? (await id(insert, values));
      if (rowId == null) throw new Error('No se pudo obtener el ID de un registro del seed.');
      return rowId;
    };

    // Se infieren defaults, PK generadas y nulabilidad de los INSERT de la API.
    const { rows: [dates] } = await client.query<{ today: string; monday: string; sunday: string }>(`
      SELECT to_char(local_now, 'YYYY-MM-DD') AS today,
             to_char(date_trunc('week', local_now), 'YYYY-MM-DD') AS monday,
             to_char(date_trunc('week', local_now) + INTERVAL '6 days', 'YYYY-MM-DD') AS sunday
      FROM (SELECT CURRENT_TIMESTAMP AT TIME ZONE 'America/Guayaquil' AS local_now) t`);

    const accounts = [
      { role: 'nutricionista', email: 'dkfitt-seed-nutri@' + domain, password: 'DevNutri#2026' },
      { role: 'paciente', email: 'dkfitt-seed-paciente@' + domain, password: 'DevPaciente#2026' },
    ];
    const userIds: number[] = [];
    for (const account of accounts) {
      const hash = await bcrypt.hash(account.password, rounds);
      const userId = await id(`
        INSERT INTO usuarios AS u
          (correo_institucional, contrasena_hash, nombres, apellidos, edad, sexo,
           fecha_nacimiento, rol, estado, requiere_cambio_contrasena)
        VALUES ($1, $2, 'Seed DK FITT', $3, 30, 'O', '1996-01-01', $4, 'activo', FALSE)
        ON CONFLICT (correo_institucional) DO UPDATE
          SET contrasena_hash = EXCLUDED.contrasena_hash, estado = 'activo',
              requiere_cambio_contrasena = FALSE
          WHERE u.rol = EXCLUDED.rol AND u.nombres = EXCLUDED.nombres
            AND u.apellidos = EXCLUDED.apellidos
        RETURNING id_usuario AS id`, [account.email, hash, prefix, account.role]);
      if (userId == null) throw new Error('El correo ya pertenece a otra cuenta: ' + account.email);
      userIds.push(userId);
    }
    const [nutri, patient] = userIds;
    const nutriProfile = await ensure(
      'SELECT id_perfil_nutricionista AS id FROM perfiles_nutricionista WHERE id_usuario = $1', [nutri],
      `INSERT INTO perfiles_nutricionista (id_usuario, numero_registro_profesional, especialidad)
       VALUES ($1, $2, 'Nutricion clinica') RETURNING id_perfil_nutricionista AS id`,
      [nutri, 'SEED-DEV-' + nutri],
    );
    const profile = await ensure(
      'SELECT id_perfil AS id FROM perfiles_paciente WHERE id_usuario = $1', [patient],
      'INSERT INTO perfiles_paciente (id_usuario) VALUES ($1) RETURNING id_perfil AS id', [patient],
    );
    await client.query(`UPDATE perfiles_paciente
      SET nivel_actividad_fisica = 'medio', objetivo = 'Mantener peso',
          alergias_intolerancias = NULL, restricciones_alimenticias = NULL,
          formulario_completado = TRUE, fecha_ultima_actualizacion = NOW()
      WHERE id_perfil = $1`, [profile]);
    await client.query(`INSERT INTO actividades_fisicas_intereses (id_perfil, deporte)
      VALUES ($1, 'gimnasio') ON CONFLICT DO NOTHING`, [profile]);

    const evaluation = await ensure(
      `SELECT id_evaluacion AS id FROM evaluaciones_clinicas
       WHERE id_perfil = $1 AND id_nutricionista = $2 AND fecha_evaluacion = $3
       ORDER BY id_evaluacion LIMIT 1`, [profile, nutri, dates.monday],
      `INSERT INTO evaluaciones_clinicas
         (id_perfil, id_nutricionista, fecha_evaluacion, peso_kg, altura_cm, tmb_kcal,
          calorias_diarias_calculadas, distribucion_carbohidratos_pct,
          distribucion_proteinas_pct, distribucion_grasas_pct)
       VALUES ($1, $2, $3, 70, 170, 1500, $4, 50, 25, 25) RETURNING id_evaluacion AS id`,
      [profile, nutri, dates.monday, target],
    );

    const plan = await ensure(
      `SELECT id_plan AS id FROM planes_nutricionales
       WHERE id_perfil = $1 AND id_nutricionista = $2 AND notas = $3 AND fecha_inicio = $4`,
      [profile, nutri, prefix, dates.monday],
      `INSERT INTO planes_nutricionales
         (id_perfil, id_nutricionista, notas, fecha_inicio, fecha_fin, id_evaluacion)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_plan AS id`,
      [profile, nutri, prefix, dates.monday, dates.sunday, evaluation],
    );
    // Conserva los seguimientos de semanas anteriores en sus días originales.
    await client.query(`UPDATE planes_nutricionales
      SET estado = 'finalizado', modulo_habilitado = FALSE
      WHERE id_perfil = $1 AND id_nutricionista = $2 AND notas = $3
        AND id_plan <> $4 AND estado = 'activo'`, [profile, nutri, prefix, plan]);
    await client.query(`UPDATE planes_nutricionales
      SET estado = 'activo', modulo_habilitado = TRUE,
          fecha_activacion = COALESCE(fecha_activacion, NOW())
      WHERE id_plan = $1`, [plan]);

    const week = await ensure(
      'SELECT id_semana AS id FROM planes_semanales WHERE id_plan = $1 AND numero = 1', [plan],
      `INSERT INTO planes_semanales (id_plan, numero, fecha_inicio_semana, fecha_fin_semana)
       VALUES ($1, 1, $2, $3) RETURNING id_semana AS id`, [plan, dates.monday, dates.sunday],
    );
    const menus = [];
    for (const meal of meals) {
      // La API solo lee tiempos_comida. Verificar nombre, orden y horarios al insertar.
      const time = await ensure(
        `SELECT id_tiempo_comida AS id FROM tiempos_comida
         WHERE LOWER(nombre::text) = $1 AND activo ORDER BY orden, id_tiempo_comida LIMIT 1`, [meal.name],
        `INSERT INTO tiempos_comida (nombre, hora_inicio, hora_fin, orden, activo)
         VALUES ($1, $2, $3, $4, TRUE) RETURNING id_tiempo_comida AS id`,
        [meal.name, meal.start, meal.end, meal.order],
      );
      const name = prefix + ' ' + meal.dish;
      const dish = await ensure(
        'SELECT id_plato AS id FROM platos WHERE nombre = $1 AND id_tiempo_comida = $2 AND activo',
        [name, time],
        `INSERT INTO platos (nombre, id_tiempo_comida, calorias_totales, tiempo_preparacion_min, activo)
         VALUES ($1, $2, $3, 20, TRUE) RETURNING id_plato AS id`, [name, time, meal.kcal],
      );
      menus.push({ time, dish, kcal: meal.kcal });
    }

    const exercise = await ensure(
      `SELECT id_ejercicio AS id FROM ejercicios
       WHERE nombre = $1 AND deporte = 'gimnasio' AND activo AND duracion_min BETWEEN 1 AND 60`,
      [prefix + ' Caminata en cinta'],
      `INSERT INTO ejercicios (nombre, categoria, duracion_min, frecuencia_semanal, intensidad, deporte, activo)
       VALUES ($1, 'cardio', 20, 7, 'baja', 'gimnasio', TRUE) RETURNING id_ejercicio AS id`,
      [prefix + ' Caminata en cinta'],
    );
    const dayIds: number[] = [];
    for (const [offset, day] of days.entries()) {
      const dayId = await ensure(
        'SELECT id_dia_plan AS id FROM dias_plan WHERE id_semana = $1 AND dia_semana = $2',
        [week, day],
        `INSERT INTO dias_plan (id_semana, dia_semana, fecha)
         VALUES ($1, $2, $3::date + $4::int) RETURNING id_dia_plan AS id`,
        [week, day, dates.monday, offset],
      );
      dayIds.push(dayId);
      for (const menu of menus) {
        await client.query(`INSERT INTO menus_diarios
          (id_dia_plan, id_tiempo_comida, id_plato, calorias_aportadas)
          VALUES ($1, $2, $3, $4) ON CONFLICT (id_dia_plan, id_tiempo_comida) DO NOTHING`,
        [dayId, menu.time, menu.dish, menu.kcal]);
      }
      await client.query(`INSERT INTO ejercicios_diarios (id_dia_plan, id_ejercicio)
        VALUES ($1, $2) ON CONFLICT (id_dia_plan, id_ejercicio) DO NOTHING`, [dayId, exercise]);
    }

    const todayId = await id('SELECT id_dia_plan AS id FROM dias_plan WHERE id_semana = $1 AND fecha = $2',
      [week, dates.today]);
    if (todayId == null) throw new Error('La semana del seed debe contener la fecha de hoy.');
    const intake = await ensure(
      `SELECT id_consumo_adicional AS id FROM consumos_adicionales
       WHERE id_perfil = $1 AND fecha = $2 AND descripcion_alimento = $3`,
      [profile, dates.today, prefix + ' Yogur con fruta'],
      `INSERT INTO consumos_adicionales
         (id_perfil, fecha, descripcion_alimento, hora, calorias_estimadas, confirmado, calorias_sumadas)
       VALUES ($1, $2, $3, '16:00', 150, TRUE, TRUE) RETURNING id_consumo_adicional AS id`,
      [profile, dates.today, prefix + ' Yogur con fruta'],
    );
    await client.query(`UPDATE consumos_adicionales
      SET confirmado = TRUE, calorias_sumadas = TRUE, calorias_estimadas = 150
      WHERE id_consumo_adicional = $1`, [intake]);
    const control = await ensure(
      'SELECT id_control AS id FROM control_calorico WHERE id_perfil = $1 AND fecha = $2',
      [profile, dates.today],
      `INSERT INTO control_calorico (id_perfil, fecha, id_dia_plan, calorias_objetivo)
       VALUES ($1, $2, $3, $4) RETURNING id_control AS id`, [profile, dates.today, todayId, target],
    );
    await client.query(`UPDATE control_calorico
      SET id_dia_plan = $2, calorias_objetivo = $3, calorias_consumidas_adicional = (
        SELECT COALESCE(SUM(calorias_estimadas), 0) FROM consumos_adicionales
        WHERE id_perfil = $4 AND fecha = $5 AND confirmado AND calorias_sumadas
      )
      WHERE id_control = $1`, [control, todayId, target, profile, dates.today]);

    await client.query('COMMIT');
    console.table(accounts.map((account, index) => ({ ...account, id_usuario: userIds[index] })));
    console.log({ nutriProfile, profile, evaluation, plan, week, dayIds, menus, exercise, intake, control });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

seed().catch((error: unknown) => {
  console.error('seed:dev falló:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
