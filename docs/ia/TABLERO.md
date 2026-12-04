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

## Hecho
- [x] API-37 (P0) "Hoy" en hora de Ecuador: utils/fecha-ecuador.ts, CURRENT_DATE → fecha de Guayaquil y pruebas (`npm test`). Rama richard/fecha-ecuador, sin push (2026-12-03)
- [x] T-0 Crear la memoria compartida del equipo en docs/ia (2026-12-03)
