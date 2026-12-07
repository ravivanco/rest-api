# TABLERO - rest-api

Etiquetas: #claude (Arquitecto) | #codex (Implementador) | #antigravity (Analista) | #richard | #damarys
Si una tarea está "en curso", pon quién la tiene: `(en curso: Damarys)`.
Numeración: las tareas nuevas usan el prefijo `API-` (por ejemplo, API-44) para no repetir números con dk-fitt-mobile. T-0 a T-3 conservan su nombre.

## Pendiente
- [ ] T-1 Completar [[Idea y requisitos]] con el estado real del proyecto #richard
- [ ] T-2 Leer el código y la documentación y proponer plan y prioridades #claude
- [ ] T-3 Revisar que no haya secretos ni datos personales en el repo (es PÚBLICO) #antigravity
- [ ] API-38 (P1) GET /nutrition-plans/me/active devolvió 500: revisar los logs de Render y corregir la causa #richard
- [ ] API-39 Guardar en seguimiento_comidas/ejercicios la fecha ya validada (hoyEcuador) en vez de la fecha de la BD, para que una petición que cruza la medianoche no valide un día y guarde el siguiente #codex
- [ ] API-40 Confirmar que Render corre con TZ=UTC; si no, devolver las columnas DATE como texto (pg lee DATE a medianoche local y formatDate/toISOString puede restar un día) #richard
- [ ] API-41 alerts.repository existsToday (sin uso hoy) sigue con CURRENT_DATE: confirmar si fecha_generacion es timestamp o timestamptz antes de pasarlo a Ecuador #richard
- [ ] API-42 Repetir el análisis de API-37 (otros módulos con fecha en UTC): Antigravity no entregó resultado #antigravity
- [ ] API-43 Agregar eslint a devDependencies (`npm run lint` falla: no está instalado) #codex
- [ ] API-44 Actualizar "engines" de package.json a Node >= 22 (`npm test` usa node --test con TypeScript nativo) #codex

### Auditoría de rendimiento y seguridad 2026-12-06 — ESPERANDO APROBACIÓN DE RICHARD
Informe, diagrama y plan de pruebas: [[AUDITORIA-API-2026-12-06]] y diagramas/endpoints-criticos.html. Flujo: Claude plan → Codex código → Antigravity prueba → Claude revisa → PR. Rama `richard/<tarea>`.
- [ ] API-47 P0 Seguridad: requireRole y Zod en recipe-generator, health del analizador sin api_key_inicio, IDOR de foods (?id_perfil y /:id), CORS con || (M) · rama richard/api-47-accesos #codex #antigravity
- [ ] API-45 P0 me/active: N+1 anidado e INSERT en GET contra un pool de 20; probable causa de API-38 (L) · rama richard/api-45-plan-activo #codex #antigravity
- [ ] API-46 P0 Render free: decidir plan pagado o ping; confirmar el plan efectivo en el panel (S) #richard #antigravity
- [ ] API-50 P1 dashboard: paralelizar, ON CONFLICT y endpoint de rango (aditivo, para APP-1 de la app) (L) · rama richard/api-50-dashboard #codex #antigravity
- [ ] API-52 P1 Logout sin access token (idempotente) y refresh atómico sin revocación global (L) · rama richard/api-52-sesion #codex #antigravity
- [ ] API-49 P1 meal-tracking/today, POST meal-tracking y exercise-tracking/today: menos consultas, transacción y sin escritura en GET (L) #codex #antigravity
- [ ] API-48 P1 Rate limit por usuario tras autenticar; medir los 429 después de APP-1 (M) #codex #antigravity
- [ ] API-51 P1 Pool: medir y luego statement_timeout, connectionTimeout y pool.end en SIGTERM; borrar src/infrastructure, src/interfaces y src/shared/errors (M) #codex #antigravity
- [ ] API-53 P1 Zod en query y params (foods sigue en ≤500); errores 400/403/413 en vez de 500 (M) #codex #antigravity
- [ ] API-54 P1 Timeouts de Gemini/OpenAI/fetch, SSRF de imagen_url, OTP con crypto y sin log (L) #codex #antigravity
- [ ] API-55 P2 Índices: pg_indexes + EXPLAIN y luego migración justificada (M) #codex #antigravity
- [ ] API-56 P2 Swagger en producción, revocar al suspender, jwt algorithms, hash señuelo, tipos, json 10mb, vision y scratch_* (L) #codex #antigravity

#### Prueba en vivo de Richard (producción, 2026-12-07 00:52 UTC) — DIAGNÓSTICO, esperando aprobación
- [ ] API-57 P0 `PATCH /additional-intake/:id/confirm` da 500 pero deja el consumo confirmado. Causa probable: `alertsService.evaluateCalorieExcessAlertForPatient(perfilId, consumo.fecha)` (additional-intake.service.ts:314) hace `String(fecha)` (alerts.service.ts:149) sobre un `Date` de pg, que produce "Mon Dec 07 2026 00:00:00 GMT+0000 (…)". Ese texto va a `dp.fecha = $1`, Postgres lo rechaza (22007) y errorHandler no mapea ese código, así que responde 500. Ocurre después de mover la imagen, confirmar y sumar al balance, y fuera de una transacción. Confirmar en los logs (rndr-id 572dbe67-f129-4980). Arreglo: fecha en texto YYYY-MM-DD; confirm atómico (UPDATE ... WHERE confirmado = FALSE RETURNING) e idempotente (un segundo confirm devuelve 200 con el estado actual; hoy da 422); Cloudinary fuera de la transacción; la alerta, de mejor esfuerzo #codex #antigravity
- [ ] API-38 nuevo 500 en me/active (rndr-id 06385d41-d088-4ca8): falta el mensaje del log. Hipótesis: saturación del pool (≈90 consultas a la vez, API-45). Alternativa por descartar: `ON CONFLICT (id_dia_plan, id_ejercicio)` sin índice único (42P10). API-45 sigue siendo la siguiente tarea #richard (logs) #codex
- [ ] API-58 Verificar datos del plan de prueba. (a) Dos menús por día del 1 al 5 de junio: `menus_diarios` tiene `ON CONFLICT (id_dia_plan, id_tiempo_comida)`, así que solo puede pasar con dos `dias_plan` con la misma fecha (semanas solapadas en el plan). me/active usa `LIMIT 1` y no mezcla planes. (b) El 5 y el 6 de diciembre son sábado y domingo: el plan no tiene días de fin de semana, y el dashboard de un domingo da `tiene_plan_activo=false` porque calcula `control !== null` (calorie-control.service.ts:137), lo que confunde "sin día de plan" con "sin plan". Ver SQL en el diagnóstico #richard #antigravity
- [ ] API-59 P1 Hora en UTC: `additional-intake.repository.ts:58` usa `new Date().toTimeString()` como hora por defecto, y Render corre en UTC: 19:52 de Ecuador queda guardado como 00:52. La fecha sí usa America/Guayaquil (API-37), así que fecha y hora quedan incoherentes cerca de la medianoche. Arreglo: helper `horaEcuador()` en utils/fecha-ecuador.ts, usado en todos los valores por defecto de hora, con prueba. La app no envía hora #codex #antigravity

#### Decisiones de Richard del 2026-12-07 (orden: API-57 → API-59 → API-50)
- [ ] API-45b P1 Carrera al generar los ejercicios de un día: la app llama dos veces seguidas a me/active (H-01) y las dos peticiones generan el mismo día. Generar bajo bloqueo (`pg_advisory_xact_lock` por id_dia_plan o `SELECT … FOR UPDATE`) dentro de una transacción. Codex lo propone; commit aparte en la rama richard/api-45-plan-activo #codex #antigravity
- [ ] API-47b Pruebas automáticas de API-47: 404 al pedir un alimento personalizado ajeno y 403 de un paciente en recipe-generator (node --test, sin base) · rama richard/api-47-accesos #codex
- [ ] API-58b Impedir semanas solapadas dentro de un plan: validación en el servicio y/o constraint (EXCLUDE con daterange o comprobación al crear la semana). La migración necesita la aprobación de Richard #codex #antigravity
- [ ] API-58c Script SQL para limpiar los datos del plan del paciente de prueba (días duplicados del 1 al 5 de junio). Solo propuesta: Richard lo revisa y lo ejecuta #codex #richard
- [ ] API-60 P2 Mismo error de API-57 en `alerts.service.ts:294,319`: getInactivityStreak hace `String(row.fecha)` sobre un Date de pg, y afecta a POST /api/alerts/evaluate/daily. Además, registrar en el log los 22007/22008, que ahora devuelven 400 #codex
- [ ] API-57b P3 (deuda) La clave del advisory lock del confirm `(perfilId, días)` puede coincidir con la de API-45b `(4501, perfilId)`: usar un espacio propio y actualizar el Swagger del confirm, que ya no da 422 al repetirlo #codex
- [ ] API-61 P2 BLOQUEA el merge de richard/dev-local a main: confirmar que la web clínica no depende de lo que cambia en upload. Evidencia en este repo: `POST /upload/cloudinary/sign` solo admite el rol paciente (upload.routes.ts:189), así que la web (nutricionista/admin) no puede llamarlo, y la app no lo usa (solo `/upload/intake-image`). La web sí usa `DELETE /upload/image/:publicId` y `GET /upload/images` (nutricionista/admin): ahora solo aceptan public_id bajo `dkfitt/` en producción. Repo candidato de la web: ravivanco/NutriSportFitt (no revisado: es otro proyecto; necesita autorización de Richard o confirmación de quien lo mantiene) #richard #antigravity

## Hecho
- [x] API-37 (P0) "Hoy" en hora de Ecuador: utils/fecha-ecuador.ts, CURRENT_DATE → fecha de Guayaquil y pruebas (`npm test`). Rama richard/fecha-ecuador, sin push (2026-12-03)
- [x] T-0 Crear la memoria compartida del equipo en docs/ia (2026-12-03)
