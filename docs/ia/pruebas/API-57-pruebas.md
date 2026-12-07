# Pruebas de API-57 — confirm atómico e idempotente (rama richard/api-57-confirm)

Diseño: Antigravity. Revisión: Claude. Ejecuta: Richard con agy.
**Solo servidor LOCAL** (`npm run dev`) y una base local o de pruebas; nunca Render ni producción.
Todos los consumos van **sin imagen** (no tocan Cloudinary), salvo el caso 12. **[ESCRIBE]** = inserta o borra filas en la base local. **[CONFIG]** = DDL temporal en la base local; deshazlo en el momento.
Variables: `$TOKEN` (paciente con plan activo y con el día de hoy en el plan), `$TOKEN_SIN_PLAN`, `:perfil_id`, `:hoy` (YYYY-MM-DD en hora de Ecuador).

SQL de verificación (después de cada caso [ESCRIBE]):
```sql
SELECT id_control, fecha, calorias_objetivo, calorias_consumidas_adicional, calorias_totales_consumidas, calorias_restantes
FROM control_calorico WHERE id_perfil = :perfil_id AND fecha = :hoy;
SELECT id_consumo_adicional, calorias_estimadas, confirmado, calorias_sumadas, id_control, imagen_url
FROM consumos_adicionales WHERE id_perfil = :perfil_id AND fecha = :hoy ORDER BY id_consumo_adicional DESC;
SELECT tipo, severidad, fecha_alerta FROM alertas_sistema WHERE id_perfil = :perfil_id AND tipo = 'exceso_calorico' AND fecha_alerta = :hoy;
```

| # | Paso | Esperado |
|---|---|---|
| 1 | `npm run typecheck` y `npm test` | Sin errores; pasan las pruebas de format-date y fecha-ecuador |
| 2 | **[ESCRIBE]** `GET /api/calorie-control/today`; `POST /api/additional-intake` con `{"descripcion_alimento":"Prueba cafe","calorias_estimadas":120}`; `PATCH /api/additional-intake/:id/confirm` con `{"calorias_estimadas":150}` | 200; `confirmado` y `calorias_sumadas` en true, 150 kcal, `id_control` con valor; el adicional del día sube exactamente 150 |
| 3 | **[ESCRIBE]** Quita el control de hoy (pon `id_control` a NULL en los consumos de hoy y borra la fila de hoy de `control_calorico`), luego crea y confirma otro consumo de 100 | 200; el control se vuelve a crear a partir del plan; adicional = suma de los confirmados (250); `id_control` con valor |
| 4 | **[ESCRIBE]** Con `$TOKEN_SIN_PLAN`, crea y confirma 200 kcal | 200; `control_calorico: null`; confirmado y sumado; `id_control` NULL |
| 5 | **[ESCRIBE]** Repite el confirm del caso 2 con `{"calorias_estimadas":999}` | **200** (antes daba 422); sigue en 150; los totales no cambian |
| 6 | **[ESCRIBE]** Crea un consumo de 180 y lanza 2 confirms **en paralelo** (`curl --parallel` o 2 `Start-Job`) | Los dos dan 200 (ni 500, ni 422, ni 409); los 180 se suman **una sola vez** |
| 7 | **[ESCRIBE]** Dos consumos (210 y 240) confirmados en paralelo | Los dos dan 200; el adicional sube exactamente 450; los dos con `id_control` |
| 8 | **[ESCRIBE]** Confirma un consumo que deje el día más de un 10 % por encima del objetivo | **200** (no 500); `en_exceso: true`; `ejercicios_compensatorios` con datos; fila `exceso_calorico` en las alertas; ningún 22007 en la consola |
| 9 | **[CONFIG][ESCRIBE]** (opcional) Para forzar un fallo de la alerta, crea un trigger temporal en `alertas_sistema` que lance `RAISE EXCEPTION`, confirma un consumo en exceso y **elimina el trigger y su función** en ese momento. Antigravity dejó el SQL exacto; te lo paso si haces este caso | 200; en la consola aparece `Error evaluando alerta calórica`; el consumo SÍ quedó confirmado y sumado |
| 10 | `GET /api/additional-intake/me?desde=no-es-fecha` y `GET /api/calorie-control/dashboard?date=2026-02-30` | 400 `VALIDATION_ERROR` (nunca 500) |
| 11 | **[ESCRIBE]** Elimina por la API el consumo de 210 (`DELETE /api/additional-intake/:id`) | 200; el adicional baja exactamente 210 |
| 12 | **[ESCRIBE]** (opcional, solo con una cuenta de Cloudinary de prueba) imagen en temp/ y 2 confirms en paralelo; borra la imagen al terminar | Los dos dan 200; `imagen_url` ya no contiene `/temp/` y la imagen carga en el navegador |
| 13 | **[ESCRIBE]** App contra el API local: registra y confirma una comida, también con un doble toque rápido | Sin "Error del servidor"; la comida aparece **una sola vez** y el balance la suma **una sola vez** |

Al terminar, borra los consumos de prueba y pásame ✅ o ❌ en cada caso con el código HTTP.
