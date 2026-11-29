import { pool } from './src/database/pool';

async function main() {
  try {
    const profiles = await pool.query('SELECT * FROM perfiles_paciente LIMIT 5');
    console.log('Pacientes:', profiles.rows);

    const plans = await pool.query("SELECT * FROM planes_nutricionales WHERE estado = 'activo' LIMIT 5");
    console.log('Planes Activos:', plans.rows);

    const controls = await pool.query('SELECT * FROM control_calorico LIMIT 5');
    console.log('Controles Calóricos:', controls.rows);
  } catch (error) {
    console.error('Error querying DB:', error);
  } finally {
    await pool.end();
  }
}

main();
