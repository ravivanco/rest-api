# Pruebas de API-47 — accesos indebidos (rama richard/api-47-accesos)

Diseño: Antigravity. Revisión: Claude. Ejecuta: Richard con agy.
**Solo contra el servidor LOCAL** (`npm run dev`) y una base local o de pruebas. Nunca contra producción.
Los casos marcados **[ESCRIBE]** insertan filas; bórralas al terminar (`nombre = 'Arepas Test API47'`).

## 0. Antes de todo: restricción única en `alimentos` (solo lectura; hazlo también en producción)

```sql
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = 'alimentos'::regclass AND contype IN ('u','p');
SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'alimentos';
```

- Si aparece un UNIQUE **solo sobre `nombre`**, el caso 4.2 dará 409. Avísame antes del merge: hará falta una migración a `UNIQUE (nombre, id_perfil)`, que necesita tu aprobación.
- Si no aparece, sigue con el plan.

## Variables

```bash
BASE="http://localhost:3000/api"      # ajusta el puerto si tu .env usa otro
TOKEN_PACIENTE="..."   # paciente A
TOKEN_PACIENTE_B="..." # paciente B
TOKEN_NUTRI="..."      # nutricionista
TOKEN_ADMIN="..."      # administrador
ID_PERFIL_B="..."      # id_perfil del paciente B
ID_ALIMENTO_COMUN="..." # un alimento con id_perfil NULL
```

## 1. recipe-generator (sin escritura: usa ids 999999)

| # | Petición | Esperado |
|---|---|---|
| 1.1 | `POST /recipe-generator/generate` sin token, body `{}` | 401 `UNAUTHORIZED` |
| 1.2 | Paciente en `/generate`, `/generate-generic` y `/generate-week` (body válido) | 403 `FORBIDDEN` en las 3 |
| 1.3 | Nutricionista en las 3 con ids 999999 | 404 `NOT_FOUND` (pasa el rol y la validación; no llama a OpenAI) |
| 1.4 | Administrador en las 3 con ids 999999 | 404 |
| 2.1 | Paciente en `/generate-week` con `{"id_plan":"abc","regenerar":"si"}` | **403** (el rol se comprueba antes que el body) |
| 2.2 | Nutricionista en `/generate-week` con `{}` | 400 `VALIDATION_ERROR` con `details` de id_plan, id_semana e id_evaluacion |
| 2.3 | Nutricionista con `{"id_plan":true,"id_semana":0,"id_evaluacion":-3,"regenerar":"true"}` | 400 con 4 errores |
| 2.4 | Nutricionista con `{"id_plan":"999999","id_semana":"999999","id_evaluacion":"999999","regenerar":false}` | 404 (los strings numéricos se aceptan) |

```bash
curl -i -X POST "$BASE/recipe-generator/generate-week" -H "Authorization: Bearer $TOKEN_PACIENTE" \
  -H "Content-Type: application/json" -d '{"id_plan":1,"id_semana":1,"id_evaluacion":1}'
# Repite cambiando el token, la ruta y el body según la tabla
```

## 3. Endpoint de diagnóstico eliminado

| # | Petición | Esperado |
|---|---|---|
| 3.1 | `GET /image-calorie-analyzer/health` | 404 `ROUTE_NOT_FOUND` |
| 3.2 | `GET /health` | 200 (el health general sigue funcionando) |

## 4. POST /foods/custom **[ESCRIBE]**

| # | Petición | Esperado |
|---|---|---|
| 4.1 | Paciente B crea `{"nombre":"Arepas Test API47","categoria":"carbohidratos"}` | 201, `id_perfil` = B. Guarda `ID_ALIMENTO_CUSTOM_B` |
| 4.2 | Paciente A crea el **mismo nombre** | 201 con un `id_alimento` **distinto** e `id_perfil` = A. **Si da 409 → hay UNIQUE global (ver sección 0)** |
| 4.3 | Paciente A repite 4.2 | Devuelve su propio alimento (el mismo id de 4.2, sin duplicar) |

```bash
curl -i -X POST "$BASE/foods/custom" -H "Authorization: Bearer $TOKEN_PACIENTE_B" \
  -H "Content-Type: application/json" -d '{"nombre":"Arepas Test API47","categoria":"carbohidratos"}'
```

## 5. GET /foods y GET /foods/:id (lectura)

| # | Petición | Esperado |
|---|---|---|
| 5.1 | Anónimo: `GET /foods?search=Arepas%20Test%20API47&id_perfil=$ID_PERFIL_B` | 200, `data: []` (solo el catálogo común) |
| 5.2 | Paciente A con `?id_perfil=$ID_PERFIL_B&limit=500` | 200: solo su alimento; **nunca** el de B. Se ignora el `id_perfil` de la query |
| 5.3 | Nutricionista con `?id_perfil=$ID_PERFIL_B` | 200: incluye el alimento de B |
| 5.4 | Anónimo: `GET /foods/$ID_ALIMENTO_CUSTOM_B` | 404 |
| 5.5 | Anónimo: `GET /foods/$ID_ALIMENTO_COMUN` | 200 |
| 5.6 | Paciente B (dueño): `/foods/$ID_ALIMENTO_CUSTOM_B` | 200 |
| 5.7 | Paciente A (ajeno): `/foods/$ID_ALIMENTO_CUSTOM_B` | 404 |
| 5.8 | Nutricionista: `/foods/$ID_ALIMENTO_CUSTOM_B` | 200 |
| 5.9 | `GET /foods/999999` | 404 |
| 5.10 | **App móvil:** paciente A en `GET /foods?limit=500` | 200: catálogo común más sus propios alimentos, con la misma forma que antes |

## 6. CORS (lectura)

Con `npm run dev` (NODE_ENV=development):
- `curl -i "$BASE/health" -H "Origin: http://localhost:3000"` → 200 con `Access-Control-Allow-Origin: http://localhost:3000`
- `curl -i -X OPTIONS "$BASE/foods" -H "Origin: http://localhost:3000" -H "Access-Control-Request-Method: GET"` → 204 con las cabeceras CORS

Reinicia con NODE_ENV=production (PowerShell: `$env:NODE_ENV="production"; npm run dev`; al terminar, `Remove-Item Env:NODE_ENV`), siempre contra la base local:
- Origin `http://localhost:3000` → **sin** `Access-Control-Allow-Origin` (hoy el código de estado es 500; corregirlo es API-53)
- Origin `https://dk-fitt-clinic.onrender.com` (GET y OPTIONS) → permitido, con `Access-Control-Allow-Origin`
- Sin Origin (como la app móvil) → 200

## Resultado

Anota en cada caso ✅ o ❌ con el código HTTP real y pásamelo.
