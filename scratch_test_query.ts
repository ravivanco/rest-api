import { pool } from './src/database/pool';

async function main() {
  try {
    const minutosNecesarios = 60;
    const result = await pool.query(
      `SELECT id_ejercicio, nombre, duracion_min, intensidad
       FROM   ejercicios
       WHERE  activo = TRUE
         AND  duracion_min >= $1
       ORDER  BY ABS(duracion_min - $1) ASC
       LIMIT  3`,
      [minutosNecesarios],
    );
    console.log('✅ Query success:', result.rows);
  } catch (error) {
    console.error('❌ Query error:', error);
  } finally {
    await pool.end();
  }
}

main();
