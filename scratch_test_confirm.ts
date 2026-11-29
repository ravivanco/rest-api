import { pool } from './src/database/pool';
import { additionalIntakeService } from './src/modules/additional-intake/service/additional-intake.service';

async function main() {
  const client = await pool.connect();
  try {
    console.log('--- Iniciando transacción de prueba ---');
    await client.query('BEGIN');

    // 1. Insertar nutricionista
    const nutResult = await client.query(`
      INSERT INTO usuarios 
        (correo_institucional, contrasena_hash, nombres, apellidos, edad, sexo, fecha_nacimiento, rol)
      VALUES 
        ('nutri.test@decokasas.com', 'dummy_hash', 'Nutri', 'Test', 35, 'F', '1990-01-01', 'nutricionista')
      RETURNING id_usuario
    `);
    const nutriId = nutResult.rows[0].id_usuario;

    // 2. Insertar paciente
    const pacResult = await client.query(`
      INSERT INTO usuarios 
        (correo_institucional, contrasena_hash, nombres, apellidos, edad, sexo, fecha_nacimiento, rol)
      VALUES 
        ('paciente.test@decokasas.com', 'dummy_hash', 'Paciente', 'Test', 25, 'M', '2000-01-01', 'paciente')
      RETURNING id_usuario
    `);
    const pacienteId = pacResult.rows[0].id_usuario;

    // 3. Crear perfil de paciente
    const perfilResult = await client.query(`
      INSERT INTO perfiles_paciente 
        (id_usuario, nivel_actividad_fisica, objetivo, formulario_completado)
      VALUES 
        ($1, 'medio', 'Perder peso', TRUE)
      RETURNING id_perfil
    `, [pacienteId]);
    const perfilId = perfilResult.rows[0].id_perfil;

    // 4. Crear evaluación clínica
    const evalResult = await client.query(`
      INSERT INTO evaluaciones_clinicas 
        (id_perfil, id_nutricionista, peso_kg, altura_cm, calorias_diarias_calculadas)
      VALUES 
        ($1, $2, 70.0, 170.0, 2000)
      RETURNING id_evaluacion
    `, [perfilId, nutriId]);
    const evalId = evalResult.rows[0].id_evaluacion;

    // 5. Crear plan nutricional activo
    const planResult = await client.query(`
      INSERT INTO planes_nutricionales 
        (id_perfil, id_evaluacion, id_nutricionista, estado, modulo_habilitado, fecha_inicio, fecha_activacion)
      VALUES 
        ($1, $2, $3, 'activo', TRUE, CURRENT_DATE, NOW())
      RETURNING id_plan
    `, [perfilId, evalId, nutriId]);
    const planId = planResult.rows[0].id_plan;

    // 6. Crear semana plan
    const semanaResult = await client.query(`
      INSERT INTO planes_semanales 
        (id_plan, numero, fecha_inicio_semana, fecha_fin_semana)
      VALUES 
        ($1, 1, CURRENT_DATE, CURRENT_DATE + 7)
      RETURNING id_semana
    `, [planId]);
    const semanaId = semanaResult.rows[0].id_semana;

    // 7. Crear día plan
    const diaResult = await client.query(`
      INSERT INTO dias_plan 
        (id_semana, dia_semana, fecha)
      VALUES 
        ($1, 'lunes', CURRENT_DATE)
      RETURNING id_dia_plan
    `, [semanaId]);
    const diaPlanId = diaResult.rows[0].id_dia_plan;

    // 8. Crear control calórico para hoy
    const controlResult = await client.query(`
      INSERT INTO control_calorico 
        (id_perfil, id_dia_plan, fecha, calorias_objetivo, calorias_consumidas_plan, calorias_consumidas_adicional)
      VALUES 
        ($1, $2, CURRENT_DATE, 2000, 1500, 0)
      RETURNING *
    `, [perfilId, diaPlanId]);
    console.log('✅ Control calórico inicial:', controlResult.rows[0]);

    // 9. Crear consumo adicional sin confirmar (por ejemplo, con 600 kcal, excediendo el objetivo de 2000)
    const consumoResult = await client.query(`
      INSERT INTO consumos_adicionales 
        (id_perfil, fecha, hora, descripcion_alimento, calorias_estimadas, confirmado, calorias_sumadas)
      VALUES 
        ($1, CURRENT_DATE, '15:30', 'Tarta de Chocolate', 600, FALSE, FALSE)
      RETURNING *
    `, [perfilId]);
    const consumoId = consumoResult.rows[0].id_consumo_adicional;
    console.log('✅ Consumo adicional registrado:', consumoResult.rows[0]);

    // Reemplazar temporalmente el pool.query global o llamar al servicio pasándole el pool de la transacción si fuera posible.
    // Como el servicio importa "pool" de @database/pool directamente, para ejecutarlo dentro de la misma transacción 
    // podemos mockear pool.query o simplemente ejecutar las queries manualmente usando las mismas consultas que el servicio.
    // Espera, las consultas del servicio son exactamente las que queremos probar. Si ejecutamos el servicio, éste usará el "pool"
    // global (que está fuera de la transacción si usamos conexiones concurrentes).
    // Para que el servicio use nuestra transacción, podemos redefinir temporalmente pool.query para que use client.query!
    const originalQuery = pool.query;
    (pool as any).query = function(...args: any[]) {
      return client.query.apply(client, args as any);
    };

    console.log('--- Ejecutando additionalIntakeService.confirmIntake ---');
    const result = await additionalIntakeService.confirmIntake(consumoId, perfilId, {
      calorias_estimadas: 600
    });
    console.log('🎉 Confirmación exitosa:', result);

    // Restaurar original query
    (pool as any).query = originalQuery;

  } catch (error) {
    console.error('❌ Error capturado en test:', error);
  } finally {
    console.log('--- Haciendo ROLLBACK para dejar la DB limpia ---');
    await client.query('ROLLBACK');
    client.release();
    await pool.end();
  }
}

main();
