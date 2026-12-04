# BITÁCORA - rest-api

Entradas nuevas ARRIBA. Máximo 5 líneas. Siempre indica la persona y la IA.

## 2026-12-03 21:59 - Richard (Claude Code) - API-37
- Hice: "hoy" se calcula con la hora de Ecuador (hoyEcuador/ayerEcuador) y los CURRENT_DATE de SQL usan America/Guayaquil. Pruebas para 21:00, 23:59, 00:00 y cambio de año.
- Archivos: src/utils/fecha-ecuador(.test).ts, date-validator.ts, package.json (npm test) y 17 archivos de módulos (tracking, plans, calorie-control, weight, dashboard, adherence, alerts...).
- Estado: hecho en la rama richard/fecha-ecuador (commit 23e4fff), sin push. Codex lo revisó: no hay SQL rota; dejó API-39 y API-40. Typecheck OK; el lint no corre porque falta eslint.
- Sigue: Richard hace push y abre el PR; Codex API-39 y API-43; Richard API-38, API-40 y API-41.

## 2026-12-03 - Richard (Claude chat) - T-0
- Hice: creé la memoria compartida en docs/ia y el AGENTS.md de equipo (Richard + Damarys).
- Estado: hecho.
- Sigue: Richard sube estos archivos; Damarys hace `git pull`.
