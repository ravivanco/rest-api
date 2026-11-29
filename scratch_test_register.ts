import { pool } from './src/database/pool';
import { additionalIntakeService } from './src/modules/additional-intake/service/additional-intake.service';

async function main() {
  const client = await pool.connect();
  try {
    console.log('--- Iniciando transacción de prueba de registro ---');
    await client.query('BEGIN');

    // 1. Insertar paciente
    const pacResult = await client.query(`
      INSERT INTO usuarios 
        (correo_institucional, contrasena_hash, nombres, apellidos, edad, sexo, fecha_nacimiento, rol)
      VALUES 
        ('paciente.register@decokasas.com', 'dummy_hash', 'Paciente', 'Test', 25, 'M', '2000-01-01', 'paciente')
      RETURNING id_usuario
    `);
    const pacienteId = pacResult.rows[0].id_usuario;

    const perfilResult = await client.query(`
      INSERT INTO perfiles_paciente 
        (id_usuario, nivel_actividad_fisica, objetivo, formulario_completado)
      VALUES 
        ($1, 'medio', 'Perder peso', TRUE)
      RETURNING id_perfil
    `, [pacienteId]);
    const perfilId = perfilResult.rows[0].id_perfil;

    // Mock pool.query
    const originalQuery = pool.query;
    (pool as any).query = function(...args: any[]) {
      return client.query.apply(client, args as any);
    };

    console.log('--- Ejecutando additionalIntakeService.registerIntake ---');
    const result = await additionalIntakeService.registerIntake(perfilId, {
      descripcion_alimento: 'Hamburguesa con papas',
      imagen_url: 'https://images.example.com/hamburguesa.jpg',
      calorias_estimadas: 850,
      hora: '13:00'
    });
    console.log('🎉 Registro exitoso:', result);

    // Restaurar original query
    (pool as any).query = originalQuery;

  } catch (error) {
    console.error('❌ Error en test de registro:', error);
  } finally {
    console.log('--- Haciendo ROLLBACK ---');
    await client.query('ROLLBACK');
    client.release();
    await pool.end();
  }
}

main();
