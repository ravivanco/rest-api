# BITÁCORA - rest-api

Entradas nuevas ARRIBA. Máximo 5 líneas. Siempre indica la persona y la IA.

## 2026-12-06 - Richard (Claude Code) - Auditoría del API (solo lectura)
- Hice: mapa de endpoints, verificación de los hallazgos de Antigravity (2 descartados: process.exit en código muerto y async sin capturar) y revisión de esfuerzo por Codex. Sin cambios de código ni de BD.
- Archivos: rama richard/auditoria-api: docs/ia/AUDITORIA-API-2026-12-06.md, docs/ia/diagramas/endpoints-criticos.(json|html) y TABLERO.md (API-45 a API-56).
- Estado: esperando la aprobación de Richard. Culpa del backend: Render free, me/active con N+1 (sospecha de API-38), límite de 200 por IP y GET que escriben. Además 4 fallos de seguridad (API-47).
- Sigue: Richard decide API-46 y ejecuta el plan de pruebas (solo SELECT/EXPLAIN); luego API-47 → API-45 → API-50 → API-52.

## 2026-12-03 21:59 - Richard (Claude Code) - API-37
- Hice: "hoy" se calcula con la hora de Ecuador (hoyEcuador/ayerEcuador) y los CURRENT_DATE de SQL usan America/Guayaquil. Pruebas para 21:00, 23:59, 00:00 y cambio de año.
- Archivos: src/utils/fecha-ecuador(.test).ts, date-validator.ts, package.json (npm test) y 17 archivos de módulos (tracking, plans, calorie-control, weight, dashboard, adherence, alerts...).
- Estado: hecho en la rama richard/fecha-ecuador (commit 23e4fff), sin push. Codex lo revisó: no hay SQL rota; dejó API-39 y API-40. Typecheck OK; el lint no corre porque falta eslint.
- Sigue: Richard hace push y abre el PR; Codex API-39 y API-43; Richard API-38, API-40 y API-41.

## 2026-12-03 - Richard (Claude chat) - T-0
- Hice: creé la memoria compartida en docs/ia y el AGENTS.md de equipo (Richard + Damarys).
- Estado: hecho.
- Sigue: Richard sube estos archivos; Damarys hace `git pull`.
