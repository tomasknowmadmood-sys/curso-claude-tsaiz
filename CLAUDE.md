# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Resttek: plataforma de gestión de restaurantes. Monorepo con npm workspaces (`packages/*`): una API (`api`, Express 5 + TypeScript + SQLite) y tres apps Angular 21 (`web-admin`, `web-empleados`, `web-clientes`) más una librería compartida (`web-shared`). Documentación detallada en `docs/arquitectura/` y `docs/dominio/` (en español).

## Comandos (desde la raíz)

```bash
npm install                # instala todos los workspaces
npm run seed               # puebla SQLite (idempotente, INSERT OR IGNORE)
npm run dev:api            # API en :3000 (tsx watch)
npm run dev:admin          # :4200
npm run dev:empleados      # :4201
npm run dev:clientes       # :4202
npm test                   # vitest run (solo el paquete api)
```

- Test en modo watch: `cd packages/api && npm run test:watch`
- Un solo test: `cd packages/api && npx vitest run src/services/order.service.test.ts` (o `-t "nombre"`)
- Build de un frontend: `npm run build -w @resttek/web-admin` (idem `web-empleados`, `web-clientes`)
- No hay linter configurado ni tests de frontend a nivel raíz; `npm test` solo cubre la API.
- Los frontends hacen proxy de `/api` a `localhost:3000` (`proxy.conf.json`); acceder siempre por el puerto del frontend.
- Credenciales de prueba tras el seed: la contraseña es el propio email (p. ej. `admin@resttek.com`). Lista completa en `README.md`.

## Arquitectura y dominio

No se duplica aquí. Consulta antes de tocar código:

- [docs/arquitectura/arquitectura-general.md](docs/arquitectura/arquitectura-general.md): visión del monorepo.
- [docs/arquitectura/arquitectura-api.md](docs/arquitectura/arquitectura-api.md): la API combina dos estilos (hexagonal + DDD solo en `employee`, por capas en el resto).
- [docs/arquitectura/arquitectura-frontend.md](docs/arquitectura/arquitectura-frontend.md): patrón Store, diferencias entre apps y `web-shared`.
- [docs/dominio/glosario.md](docs/dominio/glosario.md) y [docs/dominio/modelo-datos.md](docs/dominio/modelo-datos.md): dominio y datos.

Aviso: `@resttek/web-shared` se consume desde el fuente, así que los cambios ahí requieren reiniciar el dev server del frontend.

## Otros

- `scripts/seed-issues.sh` crea issues de GitHub desde `scripts/issues.json` (requiere `gh` y `jq`).
- Convención del usuario: documentación `.md` en español, código en inglés.
