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

## Hecho
- [x] API-37 (P0) "Hoy" en hora de Ecuador: utils/fecha-ecuador.ts, CURRENT_DATE → fecha de Guayaquil y pruebas (`npm test`). Rama richard/fecha-ecuador, sin push (2026-12-03)
- [x] T-0 Crear la memoria compartida del equipo en docs/ia (2026-12-03)
