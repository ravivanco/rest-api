# dk-fitt-api (rest-api)

Backend de la app DK FITT (repo dk-fitt-mobile): Node.js + Express + TypeScript + PostgreSQL.

```bash
npm install
npm run dev
```

Memoria del equipo (tablero, bitácora, decisiones): `docs/ia/`.

## Datos de desarrollo

Con Node 26, configura `.env` con `NODE_ENV=development` y una base PostgreSQL
local que tenga el esquema base y las migraciones 002–012. Ejecuta `npm run seed:dev`.

| Rol | Correo | Contraseña de prueba |
| --- | --- | --- |
| Nutricionista | `dkfitt-seed-nutri@<dominio>` | `DevNutri#2026` |
| Paciente | `dkfitt-seed-paciente@<dominio>` | `DevPaciente#2026` |

Usa `INSTITUTIONAL_DOMAIN` como dominio o `example.test` si está vacío. Las
credenciales son públicas y solo sirven para la base local. Puedes repetir el
comando para tener un plan activo de lunes a domingo y un consumo de hoy
según la fecha de Guayaquil.
