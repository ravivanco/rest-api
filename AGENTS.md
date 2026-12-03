# AGENTS.md - rest-api (proyecto en EQUIPO)

Este proyecto lo trabajan **Richard** (ravivanco) y **Damarys** (Yeedamarys), cada uno con sus IA.

## Roles de las IA (cada una hace SOLO lo suyo)
- Claude Code = ARQUITECTO: planes, arquitectura, decisiones, cambios grandes. Llena el TABLERO.
- Codex = IMPLEMENTADOR: programa tareas ya planificadas, tests y correcciones.
- Antigravity = ANALISTA: lee, audita, documenta, investiga. No edita código de producción.
- Si te piden algo de otro rol: avisa y propone dejarlo en el TABLERO para quien corresponde.

## Memoria COMPARTIDA (vive en este repo, carpeta docs/ia)
- Tablero:    docs/ia/TABLERO.md
- Bitácora:   docs/ia/BITACORA.md
- Idea:       docs/ia/Idea y requisitos.md
- Decisiones: docs/ia/Decisiones.md

Al EMPEZAR: `git pull`, luego lee el Tablero y las últimas 5 entradas de la Bitácora. Toma solo tareas con tu etiqueta.
Al TERMINAR: marca tu tarea, agrega tu entrada ARRIBA en la Bitácora (indica la persona: Richard o Damarys) y crea tareas para otros si hace falta.

## Reglas de equipo
- Nunca trabajes directo en `main`. Rama por tarea: `richard/<tarea>` o `damarys/<tarea>`, y Pull Request.
- Antes de editar un archivo que otra persona tiene "en curso" en el Tablero, pregunta.
- Trabaja SOLO dentro de este proyecto. Nunca guardes contraseñas ni claves en el repo (usa .env).

## Proyecto
- Qué es: Backend dk-fitt-api de la app DK FITT: usuarios, autenticación, datos de fitness/nutrición y análisis con IA.
- Stack: Node.js + Express + TypeScript, PostgreSQL (pg), JWT + bcryptjs, Zod, Swagger, Cloudinary, Gemini y Google Vision. Despliegue en Render (render.yaml).
- Comandos: npm install | npm run dev | npm run build | npm start | npm run lint | npm run typecheck
- Proyecto relacionado: dk-fitt-mobile (app móvil que consume este API).
