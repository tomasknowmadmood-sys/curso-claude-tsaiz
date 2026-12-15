# Resumen del proyecto Resttek

## ¿De qué trata?

**Resttek** es una plataforma de gestión de restaurantes. Da servicio a tres tipos de usuario:

- **Administradores**: gestionan restaurantes, empleados, ingredientes y platos.
- **Empleados** (cocina, barra y salón): atienden y siguen el estado de los pedidos.
- **Clientes**: consultan la carta de un restaurante y hacen pedidos.

Todas las aplicaciones se apoyan en una única API REST que guarda los datos en SQLite.

## ¿Cómo se compone?

Es un **monorepo** con **npm workspaces** (`packages/*`) formado por 5 paquetes:

| Paquete | Tipo | Puerto | Descripción |
| --- | --- | --- | --- |
| `@resttek/api` | Backend | **3000** | API REST (Express 5 + TypeScript) sobre SQLite (`packages/api/resttek.db`) |
| `@resttek/web-admin` | App Angular | **4200** | Panel de administración |
| `@resttek/web-empleados` | App Angular | **4201** | App para empleados (cocina, barra, salón) |
| `@resttek/web-clientes` | App Angular | **4202** | App de pedidos para clientes |
| `@resttek/web-shared` | Librería Angular | — | Código común: auth, interceptors, guards y componentes compartidos. Se consume desde el fuente (no se compila aparte) |

### Cómo se conectan

- Las tres apps Angular dependen de `web-shared`. No dependen entre sí.
- Cada app tiene un `proxy.conf.json` que redirige `/api` a `http://localhost:3000`, así que en desarrollo se entra siempre por el puerto del frontend.
- La API expone sus rutas bajo `/api/v1/...` (más `/health`) y es la única que accede a SQLite.
- La autenticación usa **JWT**: el login devuelve un token que el `AuthInterceptor` de `web-shared` añade a cada petición.

```mermaid
graph LR
    subgraph Navegador
        U1["Administrador"]
        U2["Empleado"]
        U3["Cliente"]
    end

    subgraph "Frontends (Angular 21)"
        WA["web-admin<br/>:4200<br/><code>npm run dev:admin</code>"]
        WE["web-empleados<br/>:4201<br/><code>npm run dev:empleados</code>"]
        WC["web-clientes<br/>:4202<br/><code>npm run dev:clientes</code>"]
        WS["web-shared<br/>(librería, sin puerto)"]
    end

    subgraph Backend
        API["api (Express 5)<br/>:3000<br/><code>npm run dev:api</code>"]
        DB[("SQLite<br/>resttek.db")]
    end

    U1 --> WA
    U2 --> WE
    U3 --> WC

    WA -. importa .-> WS
    WE -. importa .-> WS
    WC -. importa .-> WS

    WA -- "proxy /api → :3000" --> API
    WE -- "proxy /api → :3000" --> API
    WC -- "proxy /api → :3000" --> API

    API --> DB
```

### Endpoints principales de la API

| Ruta | Uso |
| --- | --- |
| `/api/v1/auth` | Login (JWT) |
| `/api/v1/employees` | Empleados |
| `/api/v1/restaurants` | Restaurantes (privado) |
| `/api/v1/restaurants/:restaurantId/ingredients` | Ingredientes de un restaurante |
| `/api/v1/restaurants/:restaurantId/dishes` | Platos de un restaurante |
| `/api/v1/restaurants/:restaurantId/employees` | Empleados de un restaurante |
| `/api/v1/public/restaurants` | Restaurantes y platos públicos (para clientes) |
| `/api/v1/orders` | Pedidos |
| `/health` | Comprobación de estado |

## Stack tecnológico

### Backend (`api`)

- **Node.js 22+** y **TypeScript 5.9**
- **Express 5** con `cors`
- **SQLite** (`sqlite3`); en tests usa una base en memoria (`NODE_ENV=test`)
- **JWT** (`jsonwebtoken`) y **bcrypt** para la autenticación
- **tsx** para desarrollo con recarga en caliente
- **Vitest** + **Supertest** para tests
- Arquitectura mixta: **hexagonal + DDD** en el contexto `employee` y **por capas** (models / repositories / services / controllers / routes) en el resto

### Frontend (`web-admin`, `web-empleados`, `web-clientes`, `web-shared`)

- **Angular 21**: componentes standalone y signals
- **RxJS 7.8**
- **lucide-angular** para los iconos
- Patrón **Store** por feature para el estado
- Angular CLI (`@angular/build`) para servir y compilar

### Herramientas del monorepo

- **npm workspaces**: un solo `npm install` desde la raíz
- Scripts centralizados en el `package.json` raíz

## Cómo arrancarlo

Desde la raíz del repositorio:

```bash
npm install          # 1. Instala las dependencias de todos los paquetes
npm run seed         # 2. Carga datos de prueba en SQLite (se puede repetir sin duplicar)

npm run dev:api        # API            → http://localhost:3000
npm run dev:admin      # web-admin      → http://localhost:4200
npm run dev:empleados  # web-empleados  → http://localhost:4201
npm run dev:clientes   # web-clientes   → http://localhost:4202
```

Cada `dev:*` ocupa una terminal. La API tiene que estar levantada para que los frontends funcionen.

Otros comandos útiles:

```bash
npm test                                # Tests de la API (Vitest)
npm run build -w @resttek/web-admin     # Build de un frontend (idem web-empleados, web-clientes)
```

**Credenciales de prueba** (después del seed): la contraseña es el propio email, por ejemplo `admin@resttek.com` / `admin@resttek.com`. La lista completa está en el [README](../README.md).

> Los cambios en `web-shared` requieren reiniciar el dev server del frontend, porque se consume desde el fuente.

## Más documentación

- [Arquitectura general](arquitectura/arquitectura-general.md)
- [Arquitectura de la API](arquitectura/arquitectura-api.md)
- [Arquitectura del frontend](arquitectura/arquitectura-frontend.md)
- [Glosario](dominio/glosario.md) y [modelo de datos](dominio/modelo-datos.md)
