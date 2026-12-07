# Pruebas de API-60 — evaluación diaria de alertas (rama richard/api-60-alertas)

Diseño: Antigravity. Revisión: Claude. Ejecuta: Richard con agy.
**Solo servidor LOCAL y base local.** Confirma antes que `DB_HOST` es localhost. **[ESCRIBE]** = modifica la base local.

| # | Paso | Esperado |
|---|---|---|
| 1 | `npm test` y `npm run dev` | 10/10 pruebas (4 de inactivity-streak); `GET /api/health` responde 200 |
| 2 | **[ESCRIBE]** Elige un `id_perfil` con plan activo y `modulo_habilitado`, y dos fechas consecutivas D1 < D2 de `dias_plan` que tengan menús. Quita sus `seguimiento_comidas` de D1 y D2, y sus alertas `inactividad` con `fecha_alerta >= D1` | El paciente queda con 2 días planificados sin registros y sin alerta crítica previa |
| 3 | Inicia sesión como nutricionista: `POST /api/auth/login` | 200 con `access_token` |
| 4 | **[ESCRIBE]** Llama 2 veces a `POST /api/alerts/evaluate/daily` con `{"fecha":"<D2>"}` | **Las dos responden 200** (antes daba 500). Ningún `[errorHandler] 22007` en la consola. La 1.ª genera al menos 1 alerta; la 2.ª no falla ni la duplica |
| 5 | `SELECT severidad, to_char(fecha_alerta,'YYYY-MM-DD'), datos->>'dias_consecutivos', datos->>'fecha_inicio_inactividad', (datos->>'fecha_inicio_inactividad' ~ '^\d{4}-\d{2}-\d{2}$') AS formato_ok FROM alertas_sistema WHERE id_perfil = <ID> AND tipo = 'inactividad' ORDER BY fecha_generacion DESC LIMIT 5;` | 1 alerta para D2: `critica`, días ≥ 2, inicio = D1 (o un día anterior de la racha) y `formato_ok = true` |

Pásame ✅ o ❌ en cada caso.
