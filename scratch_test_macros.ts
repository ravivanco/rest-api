import { pool } from './src/database/pool';

async function main() {
  try {
    const perfilId = 1;
    const fecha = '2026-08-06';
    const planMacrosResult = await pool.query(
      `SELECT
         COALESCE(SUM(macros.proteinas_totales), 0) AS proteinas,
         COALESCE(SUM(macros.carbohidratos_totales), 0) AS carbohidratos,
         COALESCE(SUM(macros.grasas_totales), 0) AS grasas
       FROM seguimiento_comidas sc
       JOIN menus_diarios md ON md.id_menu_diario = sc.id_menu_diario
       LEFT JOIN LATERAL (
         SELECT
           SUM(COALESCE(ad.proteinas, al.proteinas_g, 0) * pi.cantidad_g / 100) AS proteinas_totales,
           SUM(COALESCE(ad.carbohidratos, al.carbohidratos_g, 0) * pi.cantidad_g / 100) AS carbohidratos_totales,
           SUM(COALESCE(ad.grasas, al.grasas_g, 0) * pi.cantidad_g / 100) AS grasas_totales
         FROM plato_ingredientes pi
         LEFT JOIN alimentos_detalle ad ON ad.id_alimento_detalle = pi.id_alimento_detalle
         LEFT JOIN alimentos al ON al.id_alimento = pi.id_alimento
         WHERE pi.id_plato = md.id_plato
       ) macros ON TRUE
       WHERE sc.id_perfil = $1
         AND sc.realizado = TRUE
         AND sc.fecha_registro = $2`,
      [perfilId, fecha]
    );
    console.log('✅ Query success:', planMacrosResult.rows);
  } catch (error) {
    console.error('❌ Query failed:', error);
  } finally {
    await pool.end();
  }
}

main();
