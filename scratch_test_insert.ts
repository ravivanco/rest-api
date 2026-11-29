import { pool } from './src/database/pool';

async function main() {
  try {
    console.log('--- Columnas de perfiles_paciente ---');
    const cols = await pool.query(`
      SELECT column_name, column_default, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'perfiles_paciente'
    `);
    console.log(cols.rows);

    console.log('--- Columnas de usuarios ---');
    const colsUsr = await pool.query(`
      SELECT column_name, column_default, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'usuarios'
    `);
    console.log(colsUsr.rows);
  } catch (error) {
    console.error(error);
  } finally {
    await pool.end();
  }
}

main();
