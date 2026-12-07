# Auditoría de rendimiento, errores y seguridad — rest-api / dk-fitt-api (2026-12-06)

Rama: `richard/auditoria-api`, sobre `main` en 6741ece. Nadie modificó código ni la base de datos.
Equipo: Claude (mapa, verificación y plan) · Antigravity (análisis y plan de pruebas) · Codex (revisión del plan y esfuerzo).
Auditoría hermana de la app: `dk-fitt-mobile/docs/ia/AUDITORIA-RENDIMIENTO-2026-12-06.md`.
Diagrama de endpoints críticos: [diagramas/endpoints-criticos.html](diagramas/endpoints-criticos.html). Fuente: `diagramas/endpoints-criticos.json`, con la evidencia anclada a 6741ece.

## Conclusión: qué parte es culpa del backend

| Causa | Parte del backend | Evidencia |
|---|---|---|
| Arranque en frío | **Toda.** El servicio se duerme y la app corta a los 15 s | `render.yaml:19` `plan: free` |
| `mi-plan` lento o con 500 | **Grande.** `me/active` lanza decenas de consultas a la vez contra 20 conexiones que esperan 2 s | `nutrition-plans.repository.ts:477-493`, `nutrition-plans.service.ts:225-236`, `src/database/pool.ts:19-29` |
| Errores 429 "Demasiadas peticiones" | **Compartida.** 200 peticiones por IP cada 15 min frente a las 22-30 que la app gasta por toque | `src/config/env.ts:41`, `src/app.ts:103` |
| Dashboard lento | **Grande.** De 6 a 9 consultas en serie y un INSERT dentro de un GET | `calorie-control.service.ts:13-120` |
| Peticiones repetidas o duplicadas | **De la app** (ver APP-1, APP-2, APP-4 y APP-6) | — |

> Hipótesis por confirmar (Codex): que el 500 de API-38 venga de la saturación del pool. Hay que verlo en los logs de Render (SQLSTATE o "timeout exceeded when trying to connect"). También falta confirmar en el panel que el plan **efectivo** sea free.

## Mapa de endpoints

Prefijo `/api` (`src/app.ts`) y subrouters en `src/routes.ts:62-88`. Todos pasan antes por `globalLimiter` (`app.ts:103`).

| Método | Ruta | Router | Tablas | Pantalla de la app | Crítico |
|---|---|---|---|---|---|
| POST | /auth/login · /auth/refresh · /auth/logout | `auth.routes.ts` (logout en 128-133) | usuarios, refresh_tokens | login, interceptor de axios, cerrar sesión | Sí (arranque) |
| GET | /nutrition-plans/me/active | `nutrition-plans.routes.ts:70-75` | planes_nutricionales, planes_semanales, dias_plan, menus_diarios, platos, tiempos_comida, ejercicios_diarios (**INSERT**), ejercicios | mi-plan (2 veces al abrir) | **Sí** |
| GET | /nutrition-plans/:planId/weeks | `nutrition-plans.routes.ts:343-348` | Las mismas, sin ejercicios | mi-plan, al marcar una comida | Sí |
| GET | /calorie-control/dashboard?date= | `calorie-control.routes.ts:47-52` | control_calorico (**INSERT**), planes, dias_plan, seguimiento_comidas, platos, consumos_adicionales, evaluaciones_clinicas, ejercicios | home, control-calórico, mi-plan (una vez por día del plan) | **Sí** |
| GET / POST | /meal-tracking/today · /meal-tracking | `meal-tracking.routes.ts:50-55, 102-108` | Plan completo, seguimiento_comidas (sin filtro), control_calorico | mi-plan (marcar ✓ o ✗) | **Sí** |
| GET | /exercise-tracking/today | `exercise-tracking.routes.ts:27-32` | dias_plan, ejercicios_diarios (**INSERT**), seguimiento_ejercicios | mi-plan, pestaña Ejercicios | Sí |
| GET | /clinical-evaluations/me/history | `clinical-evaluations.routes.ts:94-99` | evaluaciones_clinicas, perfiles_paciente, usuarios | home, control-calórico, datos-médicos, biom-editar | Sí |
| GET | /weight-records/me | `weight-records.routes.ts:95-100` | registros_peso | control-calórico, progreso | Sí |
| GET | /appointments/me | `appointments.routes.ts:53-58` | citas, usuarios | home (en cada foco) | Sí |
| GET | /patient-profile/me · /options | `patient-profile.routes.ts:87-92` | perfiles_paciente, condiciones, preferencias, alimentos, actividades | datos-médicos, form07 | Media |
| GET | /foods?limit=500 | `foods.routes.ts:42` (`optionalAuthenticate`) | alimentos | datos-médicos, form07 | Media |
| GET | /exercises?page=1..N | `exercises.routes.ts:74` (pública) | ejercicios | ejercicios, mi-plan | Media |
| POST | /upload/*, /image-calorie-analyzer/analyze, /additional-intake | `upload.routes.ts`, `image-calorie-analyzer.routes.ts` | Cloudinary, Gemini, consumos_adicionales | control-calórico (foto) | No (solo al usarlo) |

## Hallazgos verificados y plan

Esfuerzo (estimado por Codex): S < 2 h · M medio día · L 1-2 días. Todas las tareas las implementa #codex y las prueba #antigravity.

| # | Sev. | Área | Archivo:línea | Evidencia | Arreglo propuesto | Esf. | ¿Rompe contrato con la app? | Implementa | Prueba |
|---|---|---|---|---|---|---|---|---|---|
| API-45 | P0 | Consultas | `nutrition-plans.repository.ts:477-493`, `nutrition-plans.service.ts:225-236`, `utils/exercise-limiter.ts:46-124` | `Promise.all` anidado de semanas × días × (menús, ejercicios) y `ensureDailyExercisesExist` (INSERT) por día: unas 2 + W + 3D consultas a la vez (≈90 para 4 semanas) | Agrupar las lecturas por IDs (`ANY($1::int[])`) y reconstruir el árbol en orden. Generar los ejercicios en lote (y más adelante, al activar el plan) | L | No, si se mantienen forma, orden y contenido | #codex | #antigravity EXPLAIN 1-2, curl me/active |
| API-46 | P0 | Hosting | `render.yaml:19` | `plan: free`: se duerme tras unos 15 min y tarda cerca de 1 min en despertar | **Decisión de Richard:** plan pagado, o ping programado como mitigación. Medir el arranque en frío | S | No | #richard | #antigravity curl en frío |
| API-47 | P0 | Seguridad | `recipe-generator.routes.ts:56,107,171`; `image-calorie-analyzer.controller.ts:89` y `routes.ts:102`; `foods.controller.ts:12-15` y `foods.routes.ts:74`; `app.ts:79-85` | Generador de recetas sin `requireRole` (y `/generate-week` sin Zod); `/image-calorie-analyzer/health` es público y devuelve `api_key_inicio`; `?id_perfil` de la query permite leer alimentos ajenos (IDOR); CORS con `\|\|` deja pasar localhost en producción | Roles y Zod en el generador; quitar el prefijo de la clave y proteger el health; controlar el dueño de los alimentos personalizados (el catálogo común sigue público); corregir las dos ramas de CORS | M | Sí para accesos indebidos; la app de paciente no usa esas rutas | #codex | #antigravity casos de error |
| API-48 | P1 | Rate limit | `src/config/env.ts:41`, `src/app.ts:103` | 200 peticiones por IP cada 15 min, antes de autenticar; usuarios detrás de NAT comparten IP | Medir los 429 **después de APP-1**. Mantener un límite por IP en la entrada y añadir cuota por usuario tras autenticar, con límites propios para las rutas costosas | M | Cambia cuándo responde 429 | #codex | #antigravity ráfaga con curl |
| API-49 | P1 | Consultas/Tx | `meal-tracking.service.ts:27-105,126-153`; `exercise-tracking.service.ts:97-114` | `today` lee el plan entero y todo `seguimiento_comidas` sin filtro; el POST hace 8-11 consultas sin transacción; `exercise-tracking/today` escribe dentro de un GET | Resolver solo el día pedido, filtrar por fecha y hacer atómicas la escritura y su acumulado. Coordinar con API-39 y API-45 | L | No | #codex | #antigravity EXPLAIN 5-7 |
| API-50 | P1 | Consultas | `calorie-control.service.ts:13-120,394-438` | 6-9 consultas en serie, `findOrCreateByDate` (INSERT en GET) y `COUNT(*)` que se descarta | Paralelizar solo las lecturas independientes y crear la fila con `ON CONFLICT` (requiere una restricción única real). **Añadir** un endpoint de rango de solo lectura con los estados de comidas, para APP-1 | L | Aditivo: desplegar antes de que la app lo use | #codex | #antigravity EXPLAIN 12, curl |
| API-51 | P1 | Pool | `src/database/pool.ts:19-29`, `src/server.ts:50-56` | `connectionTimeoutMillis: 2000`, sin `statement_timeout` y sin `pool.end()` en SIGTERM. Código muerto: `src/infrastructure/*`, `src/interfaces/*`, `src/shared/errors` | Medir la espera de conexión antes de ajustar los timeouts; drenar y cerrar el pool en SIGTERM; borrar el código muerto | M | No (pueden cambiar los errores que se ven) | #codex | #antigravity curl concurrente |
| API-52 | P1 | Auth | `auth.routes.ts:128-133`, `auth.service.ts:270-290` | El logout exige access token: pasados 15 min da 401 y el refresh token queda vivo. Dos refresh paralelos hacen que el segundo no encuentre el token y se ejecute `revokeAllUserTokens` | Logout idempotente con el refresh token. Rotación atómica, sin revocación global en carreras legítimas (relacionado con T-10 de la app) | L | Aditivo en logout; cambia qué pasa con dos refresh simultáneos | #codex | #antigravity casos auth |
| API-53 | P1 | Validación | `foods/exercises/weight-records…controller.ts` (`parseInt \|\| 20`), `middlewares/errorHandler.ts`, `middlewares/validate.ts` | `limit` sin tope; `page=-1` produce un 500; JSON roto, CORS o `22P02` dan 500; `validate` solo revisa el body | Zod también en query y params (`foods` sigue en ≤ 500 durante la transición). JSON inválido → 400, cuerpo excesivo → 413, CORS → 403 | M | Sí, solo para entradas inválidas | #codex | #antigravity casos de error |
| API-54 | P1 | I/O externo | `infrastructure/calorie-estimator.ts:55,174,179,269`; `recipe-generator.service.ts:988`; `auth.service.ts:380-410` | `fetch` y Gemini sin timeout y con SSRF por `imagen_url`; OpenAI sin timeout; OTP con `Math.random`, guardado en claro y escrito en el log | Restringir imágenes a Cloudinary propio, timeouts y tope de tamaño; OTP con `crypto.randomInt`, guardado con hash y sin log | L | Posible, si hoy se aceptan URL arbitrarias | #codex | #antigravity |
| API-55 | P2 | Índices | No hay esquema base en el repo (las migraciones empiezan en 002) | No se puede comprobar en el código | Revisar `pg_indexes` y las restricciones (SQL 0) y EXPLAIN de las consultas finales; migrar solo lo justificado | M | No | #codex | #antigravity SQL 0 |
| API-56 | P2 | Seguridad/limpieza | `app.ts:124-175` (Swagger), `admin.service.ts:269`, `middlewares/authenticate.ts:54`, `auth.service.ts:117`, `package.json` | Swagger público en producción; suspender a un usuario no revoca sus tokens; `jwt.verify` sin `algorithms`; hash señuelo inválido; `@types/express` 5 con Express 4; `express.json` de 10 MB global; `@google-cloud/vision` sin uso; 13 `scratch_*` en un repo público (sin secretos literales: leen `process.env`) | Primero la revocación al suspender; el resto, por orden | L | Sí, para consumidores de Swagger o de sesiones suspendidas | #codex | #antigravity |

**Descartados:**
- `pool.on('error') → process.exit(-1)` es código muerto: `src/infrastructure/database/pool.ts` solo lo importa `health.routes.ts`, que no se monta. El pool activo solo escribe el error en el log.
- Handlers `async` sin capturar: los 28 controladores tienen `try/catch` y llaman a `next(err)`.
- Clientes del pool sin liberar: los 16 `pool.connect()` llaman a `release()` en `finally`.
- Respuestas con `contrasena_hash` o `token_hash`: ninguna los devuelve.

**Pendiente de verificar** (Antigravity, sin confirmar por Claude): el riesgo de bloqueo del pool en el generador de recetas, porque usa `pool.query` dentro de `BEGIN` (P1, se suma a API-47 y API-54).

## Top 5 (orden de ejecución, revisado por Codex)

| Orden | Tarea | Mejora esperada | Prueba que lo confirma |
|---|---|---|---|
| 1 | API-47 (+ SSRF y OTP de API-54) | Cierra los accesos indebidos y deja de exponer el prefijo de la clave de Gemini | Casos de error: paciente en `/generate-week` → 403; `?id_perfil` ajeno → no devuelve datos ajenos |
| 2 | API-45 | `me/active` pasa de ~90 consultas a 3-5; no más 500 por el pool (API-38) | EXPLAIN 1-2; curl en caliente a me/active por debajo de 1 s; 4 en paralelo sin 500 |
| 3 | API-46 | La primera petición tras un rato sin uso deja de superar el timeout de 15 s de la app | curl en frío a /health antes y después |
| 4 | API-50 (+ API-49) | El dashboard pasa de 6-9 consultas en serie a 2-3 rondas y sin INSERT; con el endpoint de rango, mi-plan hace 1 petición en vez de 14-28 | EXPLAIN 12; curl dashboard; conteo de peticiones en CP-11 y CP-12 de la app |
| 5 | API-52 | El logout revoca siempre; dos refresh simultáneos ya no cierran todas las sesiones | Casos auth: logout con access token vencido → 204; dos refresh en paralelo → ninguna revocación global |

Después: API-48 (dimensionar el límite con datos tras APP-1), API-51, API-53, API-55 y API-56.

## Cambios que afectan a la app

- **Sin cambios para la app:** API-45, API-46, API-49, API-51 y API-55.
- **Aditivo, y hay que desplegarlo antes que la app:** API-50 (endpoint de rango) y API-52 (logout con solo refresh token).
- **Cambia respuestas solo ante entradas inválidas o accesos indebidos:** API-47, API-53 y API-54. `/foods` mantiene `limit=500`.
- **Cambia la política de 429:** API-48.

---

## Plan de pruebas (lo ejecuta Richard con agy)

> **Regla de esta fase: solo SELECT y EXPLAIN.** `EXPLAIN ANALYZE` ejecuta la consulta, así que úsalo **solo con SELECT**. No pruebes POST, PUT ni DELETE contra la base de producción, y no ejecutes curl de escritura. Las escrituras se prueban después, en la fase de implementación, con una base de prueba.
> **Ojo: algunos GET escriben** (dashboard, me/active, exercise-tracking/today crean filas). Mientras no se arreglen, llamarlos con curl inserta datos. Usa un **paciente de prueba** o, si eso no es aceptable, mide estos tres endpoints solo desde los logs de Render del uso normal.
> Sustituye `1` por el `id_perfil` y el `id_plan` del paciente de prueba.

### 1. SQL (solo lectura)

```sql
-- 0) Índices y restricciones reales (API-55; ON CONFLICT de API-50 necesita una restricción única)
SELECT tablename, indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public' AND tablename IN (
  'planes_nutricionales','planes_semanales','dias_plan','menus_diarios','ejercicios_diarios',
  'seguimiento_comidas','seguimiento_ejercicios','evaluaciones_clinicas','registros_peso',
  'control_calorico','consumos_adicionales','citas','alimentos','ejercicios','plato_ingredientes','refresh_tokens')
ORDER BY tablename, indexname;

SELECT conrelid::regclass AS tabla, conname, pg_get_constraintdef(oid)
FROM pg_constraint WHERE contype IN ('u','p') AND conrelid::regclass::text IN ('control_calorico','seguimiento_comidas','ejercicios_diarios');

-- Tamaño de las tablas (para dimensionar el EXPLAIN)
SELECT relname, n_live_tup FROM pg_stat_user_tables ORDER BY n_live_tup DESC LIMIT 20;

-- 1) me/active, paso 1
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM planes_nutricionales
WHERE id_perfil = 1 AND estado = 'activo' AND modulo_habilitado = TRUE
ORDER BY fecha_activacion DESC LIMIT 1;

-- 2) Árbol del plan en una sola consulta (base de API-45)
EXPLAIN (ANALYZE, BUFFERS)
SELECT ps.id_semana, dp.id_dia_plan, dp.fecha, md.id_menu_diario, md.id_tiempo_comida, p.nombre
FROM planes_semanales ps
LEFT JOIN dias_plan dp     ON dp.id_semana = ps.id_semana
LEFT JOIN menus_diarios md ON md.id_dia_plan = dp.id_dia_plan
LEFT JOIN platos p         ON p.id_plato = md.id_plato
WHERE ps.id_plan = 1
ORDER BY ps.numero, dp.fecha;

-- 3) clinical-evaluations/me/history
EXPLAIN (ANALYZE, BUFFERS)
SELECT ec.* FROM evaluaciones_clinicas ec WHERE ec.id_perfil = 1 ORDER BY ec.fecha_evaluacion DESC;

-- 4) weight-records/me
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM registros_peso WHERE id_perfil = 1 ORDER BY fecha DESC LIMIT 30;

-- 5) meal-tracking/today: lectura sin filtro (API-49)
EXPLAIN (ANALYZE, BUFFERS)
SELECT id_menu_diario, realizado, hora_registro FROM seguimiento_comidas WHERE id_perfil = 1;

-- 6) Validación del POST /meal-tracking (solo la lectura)
EXPLAIN (ANALYZE, BUFFERS)
SELECT dp.fecha, pn.id_perfil FROM menus_diarios md
JOIN dias_plan dp ON dp.id_dia_plan = md.id_dia_plan
JOIN planes_semanales ps ON ps.id_semana = dp.id_semana
JOIN planes_nutricionales pn ON pn.id_plan = ps.id_plan
WHERE md.id_menu_diario = 1;

-- 7) exercise-tracking/today (lectura)
EXPLAIN (ANALYZE, BUFFERS)
SELECT ed.id_ejercicio_diario, e.nombre FROM dias_plan dp
JOIN planes_semanales ps ON ps.id_semana = dp.id_semana
JOIN planes_nutricionales pn ON pn.id_plan = ps.id_plan
JOIN ejercicios_diarios ed ON ed.id_dia_plan = dp.id_dia_plan
JOIN ejercicios e ON e.id_ejercicio = ed.id_ejercicio
WHERE pn.id_perfil = 1 AND pn.estado = 'activo'
  AND dp.fecha = (NOW() AT TIME ZONE 'America/Guayaquil')::date;

-- 8) foods con búsqueda (ILIKE sin pg_trgm)
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM alimentos WHERE activo = TRUE AND (id_perfil IS NULL OR id_perfil = 1)
  AND nombre ILIKE '%pollo%' ORDER BY nombre LIMIT 500;

-- 9) appointments/me
EXPLAIN (ANALYZE, BUFFERS)
SELECT c.* FROM citas c WHERE c.id_perfil = 1 AND c.estado = 'programada' AND c.fecha_hora >= NOW()
ORDER BY c.fecha_hora DESC LIMIT 20;

-- 12) Macros consumidos del dashboard (LATERAL)
EXPLAIN (ANALYZE, BUFFERS)
SELECT SUM(pi.cantidad_gramos) FROM seguimiento_comidas sc
JOIN menus_diarios md ON md.id_menu_diario = sc.id_menu_diario
JOIN plato_ingredientes pi ON pi.id_plato = md.id_plato
WHERE sc.id_perfil = 1 AND sc.realizado = TRUE
  AND sc.fecha_registro = (NOW() AT TIME ZONE 'America/Guayaquil')::date;
```

**Qué mirar:** `Seq Scan` sobre tablas grandes en `WHERE` o `JOIN` (falta índice), `Rows Removed by Filter` alto, `Execution Time` y `Buffers: shared read` alto (el dato no estaba en caché). Para API-45, lo importante es **el número de consultas por petición** (2 + W + 3D) más que el tiempo de cada una.

### 2. Tiempos con curl (antes y después de cada arreglo)

```bash
BASE="https://dk-fitt-api.onrender.com/api"
FMT='%{http_code} connect=%{time_connect}s ttfb=%{time_starttransfer}s total=%{time_total}s size=%{size_download}B\n'

# En frío: tras 16 min o más sin tráfico
curl -sS -o /dev/null -w "FRIO /health $FMT" "$BASE/health"

# Token del paciente de prueba (credenciales en variables de entorno, nunca escritas en el comando)
TOKEN=$(curl -sS -X POST "$BASE/auth/login" -H "Content-Type: application/json" \
  -d "{\"correo_institucional\":\"$DK_USER\",\"contrasena\":\"$DK_PASS\"}" \
  | node -e "process.stdout.write(JSON.parse(require('fs').readFileSync(0,'utf8')).data.access_token)")

# En caliente: 3 repeticiones por endpoint
for p in /health /nutrition-plans/me/active /clinical-evaluations/me/history "/weight-records/me?page=1&limit=30" \
         /meal-tracking/today /exercise-tracking/today "/exercises?page=1&limit=20" /appointments/me \
         /patient-profile/me "/foods?page=1&limit=500" /calorie-control/dashboard; do
  for i in 1 2 3; do curl -sS -o /dev/null -w "CALIENTE#$i $p $FMT" -H "Authorization: Bearer $TOKEN" "$BASE$p"; done
done

# Saturación del pool (API-45): 4 me/active a la vez, como hace mi-plan con 2 usuarios
seq 4 | xargs -P 4 -I{} curl -sS -o /dev/null -w "PARALELO {} $FMT" -H "Authorization: Bearer $TOKEN" "$BASE/nutrition-plans/me/active"

# Ráfaga del limitador (API-48): cuenta cuántas respuestas son 429. Hazlo al final, porque bloquea tu IP 15 min
for i in $(seq 1 60); do curl -sS -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $TOKEN" "$BASE/calorie-control/dashboard?date=2026-12-0$((i%7+1))"; done | sort | uniq -c
```

**Cómo leerlo:**
- Si la petición en frío a `/health` tarda más de 15 s y en caliente menos de 0.3 s, esa diferencia es el arranque en frío de Render (API-46).
- Si `me/active` en caliente tarda más de 1.5 s, o da 500 en el paralelo, es el N+1 y la saturación del pool (API-45). Confírmalo en los logs de Render.
- En la ráfaga, **las fechas del dashboard crean filas en `control_calorico`** para el paciente de prueba (hallazgo de escritura en GET). Si no es aceptable, mide el 429 con `/health`, que también pasa por el limitador.

### 3. Casos de error esperados

Formatos: **F1** `{success:false, error:{code, message}}` · **F2** F1 más `details:[{field, message}]` (Zod).

| Endpoint | Sin token | Token vencido | ID ajeno o rol incorrecto | Entrada inválida | No existe |
|---|---|---|---|---|---|
| GET /nutrition-plans/me/active | 401 F1 | 401 F1 | rol nutricionista → 403 F1 | — | 200 `tiene_plan_activo:false` |
| GET /nutrition-plans/:planId/weeks | 401 | 401 | plan ajeno → 403 F1 | `abc` → hoy 400 sin details; tras API-53: 400 F2 | 404 F1 |
| GET /clinical-evaluations/me/history | 401 | 401 | rol → 403 | — | 200 lista vacía |
| GET /weight-records/me | 401 | 401 | rol → 403 | `page=-1` → **hoy 500**; tras API-53: 400 F2 | 200 `[]` |
| GET /meal-tracking/today | 401 | 401 | rol → 403 | — | 200 sin plan |
| POST /meal-tracking *(solo con base de prueba)* | 401 | 401 | menú ajeno de otro día → **hoy 422 que revela la fecha**; tras el arreglo: 403 | `{}` → 400 F2; JSON roto → **hoy 500**, luego 400 | 404 F1 |
| GET /exercises | 200 (pública) | 200 | — | `page=-1` → **hoy 500** | 404 F1 |
| GET /foods | 200 (`optionalAuthenticate`) | **hoy 200 como anónimo** | `?id_perfil=<ajeno>` → **hoy 200 (IDOR)**; tras API-47: no devuelve datos ajenos | `page=-1` → **hoy 500** | 404 F1 |
| GET /calorie-control/dashboard | 401 | 401 | rol → 403 | `date=x` → 400 F2 | 200 (y hoy **crea** una fila) |
| POST /auth/logout | **hoy 401**; tras API-52: 204 con refresh_token válido | **hoy 401 y el refresh queda vivo** | — | `{}` → 400 F2 | refresh desconocido → 204 |
| POST /recipe-generator/generate-week *(no ejecutar en prod)* | 401 | 401 | paciente → **hoy pasa**; tras API-47: 403 | `{}` → tras el arreglo 400 F2 | 404 |
| GET /image-calorie-analyzer/health | **hoy 200 y gasta cuota de Gemini** | — | tras API-47: 401 o 403 | — | — |
