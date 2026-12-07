# Pruebas de API-45 — me/active sin N+1 (rama richard/api-45-plan-activo)

Diseño: Antigravity. Revisión: Claude. Ejecuta: Richard con agy.
**Solo contra el servidor LOCAL** (`npm run dev`) y una base local o de pruebas; nunca Render ni producción.
**[ESCRIBE]** = inserta o borra filas en la base local. **[CONFIG]** = cambia la configuración de Postgres local; deshazlo al terminar.

| # | Paso | Esperado |
|---|---|---|
| 1 | Confirma que `DB_HOST` del `.env` es local. Ejecuta `npm test` y `npm run typecheck` | 6/6 pruebas en verde; typecheck sin errores |
| 2 | `SELECT indexdef FROM pg_indexes WHERE tablename = 'ejercicios_diarios';` (hazlo también en producción; es solo lectura) | Aparece un UNIQUE sobre `(id_dia_plan, id_ejercicio)`. **Si no aparece, avísame antes del merge** |
| 3 | En `origin/main` (con `git worktree` o `git stash`): `npm run dev`, entra como un paciente con plan de varias semanas y llama 2 veces a `GET /api/nutrition-plans/me/active`. Guarda la 2.ª respuesta en `main_active.json` | 200 y `tiene_plan_activo: true` |
| 4 | En la rama API-45, reinicia el servidor y haz la misma llamada con el mismo paciente, sin borrar ejercicios. Guárdala en `branch_active.json` y compara con `assert.deepStrictEqual` en Node | **0 diferencias** (orden de semanas, días, menús y ejercicios, y todos los campos de compatibilidad) |
| 5 | **[CONFIG]** `ALTER DATABASE <db_local> SET log_statement = 'all'; SELECT pg_reload_conf();` Haz 1 llamada y cuenta las sentencias en el log | Exactamente **5**: planes_nutricionales, planes_semanales, dias_plan, menus_diarios y ejercicios_diarios |
| 6 | **[ESCRIBE]** Con un paciente de prueba limpio, sin `seguimiento_ejercicios`, borra sus `ejercicios_diarios` y llama 2 veces a me/active con el log activo | 1.ª llamada: 200, **≤ 9 sentencias**, ejercicios por nombre y `total_duration_min` ≤ 60. 2.ª llamada: 5 sentencias y JSON idéntico |
| 7 | Paciente sin plan activo | 200, `tiene_plan_activo: false`, 1 sentencia |
| 8 | **[ESCRIBE]** Plan activo de prueba sin semanas; después, con una semana sin días | Sin semanas: 200, `semanas: []` (2 sentencias). Con una semana sin días: 200, la semana con `dias: []` (3 sentencias) |
| 9 | **[ESCRIBE]** `GET /api/meal-tracking/today` y `GET /api/exercise-tracking/today` (con los ejercicios de hoy borrados) | Los dos responden 200; exercise-tracking regenera los ejercicios de hoy con ≤ 60 min |
| 10 | **[CONFIG]** `ALTER DATABASE <db_local> RESET log_statement; SELECT pg_reload_conf();` Luego, 20 peticiones simultáneas a me/active (`npx autocannon -c 20 -a 20 -H "Authorization: Bearer <TOKEN>" http://localhost:<PORT>/api/nutrition-plans/me/active`) | **20/20 con 200**, ningún 500 y ningún timeout del pool en la consola. Un 429 es el límite de peticiones, no un fallo |
| 11 | **[ESCRIBE]** (opcional) Borra los ejercicios de un día y lanza 5 peticiones simultáneas | 5/5 con 200, sin 500 ni 23505. Anota cuántas filas quedaron (puede haber más de 60 min guardados; la respuesta los recorta. Ya pasaba antes) |
| 12 | App móvil contra el backend local: abre mi-plan, recorre semanas y días y registra algo de hoy | Sin errores; marca bien la semana actual y el día de hoy; menús en orden; ejercicios ≤ 60 min |

Al terminar, borra lo que insertaste en los pasos 6, 8, 9 y 11, y deja `log_statement` como estaba.
Pásame en cada caso ✅ o ❌ con el código HTTP o el número de sentencias.
