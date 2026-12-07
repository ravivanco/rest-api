# Decisiones - rest-api

Una linea por decision importante. Las decisiones de arquitectura detalladas van como ADR en el codigo (docs\adr).

- 2026-12-02 22:07 - Proyecto conectado al equipo (Richard + Damarys).
- 2026-12-07 - Zona horaria única: America/Guayaquil para "hoy", fecha y hora (BD, dashboard y registros); el servidor es la fuente (API-37/API-59). Si hay pacientes fuera de Ecuador, migrar a timestamptz y usar la zona que envíe la app. (Richard)
