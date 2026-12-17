# Auditoría OWASP Top 10 (2021) de `packages/api`

Fecha: 2026-12-17

## Alcance y método

- Alcance: `packages/api` (Express 5 + TypeScript + SQLite). Los frontends Angular quedan fuera.
- Referencia: OWASP Top 10 versión 2021 (A01–A10).
- Método: dos auditores en paralelo, de solo lectura. El primero cubrió A01–A05 y el segundo A06–A10. Ambos leyeron el código completo de la API.
- Verificación: los hallazgos se han comprobado leyendo el código. Solo el segundo auditor ejecutó `npm audit --omit=dev`. No se ha arrancado la API ni se ha explotado nada en vivo.
- Consolidación: cuando los dos auditores encontraron el mismo problema desde categorías distintas, se ha fusionado en un único hallazgo con todas sus categorías.
- Orden: de más a menos crítico. Las rutas son relativas a `packages/api/src/`.

## Resumen

Se han consolidado **21 hallazgos**: 1 crítico, 7 altos, 5 medios y 8 bajos.

| ID | Severidad | Hallazgo | Categorías OWASP |
|---|---|---|---|
| H-01 | Crítica | Secreto JWT hardcodeado y `.env` nunca cargado | A02, A07 |
| H-02 | Alta | Pedidos sin control de rol ni de pertenencia | A01 |
| H-03 | Alta | Sin aislamiento entre restaurantes (platos, ingredientes) | A01 |
| H-04 | Alta | Credenciales por defecto (contraseña = email) y sin política de contraseñas | A05, A07, A02, A09 |
| H-05 | Alta | Sin rate limiting: fuerza bruta en login y registro | A04, A07 |
| H-06 | Alta | DoS por `quantity` sin validar al crear pedidos | A04, A08 |
| H-07 | Alta | Dependencias con CVEs conocidos | A06 |
| H-08 | Alta | Ausencia total de logging de seguridad | A09 |
| H-09 | Media | Sesiones sin revocación y claims del JWT sin revalidar | A01, A07 |
| H-10 | Media | Enumeración de usuarios (registro y timing en login) | A07, A04 |
| H-11 | Media | Lógica de pedidos sin validar y sin snapshot de precio | A04 |
| H-12 | Media | CORS totalmente abierto | A05 |
| H-13 | Media | Sin cabeceras de seguridad (helmet) y `X-Powered-By` expuesto | A05 |
| H-14 | Media | Mensajes internos de error filtrados en pedidos | A05 |
| H-15 | Baja | Validación de entrada insuficiente (tipos, longitudes, URLs) | A03, A08 |
| H-16 | Baja | Datos de propietarios en endpoints públicos | A01 |
| H-17 | Baja | Listados sin tope de paginación | A04 |
| H-18 | Baja | Borrado bloqueado por claves foráneas produce 500 | A04 |
| H-19 | Baja | `jwt.verify` sin algoritmos fijados y payload sin validar | A02, A08 |
| H-20 | Baja | Sin automatización de auditoría de dependencias y `npx` sin versión fijada | A06, A08 |
| H-21 | Baja | Otros puntos de configuración | A05 |

## Cobertura por categoría

| Categoría | Resultado |
|---|---|
| A01 Broken Access Control | H-02, H-03, H-09, H-16 |
| A02 Cryptographic Failures | H-01, H-04, H-19 |
| A03 Injection | Sin inyección explotable. Solo H-15 (validación débil) |
| A04 Insecure Design | H-05, H-06, H-10, H-11, H-17, H-18 |
| A05 Security Misconfiguration | H-04, H-12, H-13, H-14, H-21 |
| A06 Vulnerable and Outdated Components | H-07, H-20 |
| A07 Identification and Authentication Failures | H-01, H-04, H-05, H-09, H-10 |
| A08 Software and Data Integrity Failures | H-06, H-15, H-19, H-20 |
| A09 Security Logging and Monitoring Failures | H-08, H-04 (seed imprime contraseñas) |
| A10 Server-Side Request Forgery | Sin hallazgos |

---

## Hallazgos críticos

### H-01 · Crítica · Secreto JWT hardcodeado y `.env` nunca cargado

- **Categorías:** A02, A07
- **Archivos:** `contexts/shared/infrastructure/http/middlewares.ts:4`, `contexts/employee/infrastructure/BcryptAuthService.ts:5`
- **Descripción:**
  - Ambos archivos usan `process.env.JWT_SECRET || 'super-secret-resttek-key'`, y el secreto está duplicado.
  - `dotenv` está en las dependencias, pero no se importa en ningún sitio de `src/`. Un `.env` con `JWT_SECRET` nunca se lee.
  - No hay comprobación de arranque que falle si falta el secreto. En la práctica se usa siempre el valor del repositorio.
- **Explotación:** cualquiera que conozca el literal firma un token válido, por ejemplo `{id: 'x', role: 'admin', restaurantId: null}`. La API no consulta la base de datos para validarlo, así que obtiene control total: crear empleados admin, borrar datos, etc.
- **Corrección:**
  - Eliminar el fallback y fallar al arrancar si `JWT_SECRET` falta o tiene menos de 32 bytes de entropía.
  - Centralizar el secreto en un único módulo de configuración y cargar `dotenv/config` en `server.ts`.
  - Fijar `algorithms: ['HS256']` y añadir `iss`/`aud`.

## Hallazgos de severidad alta

### H-02 · Alta · Pedidos sin control de rol ni de pertenencia (IDOR / BFLA)

- **Categoría:** A01
- **Archivos:** `routes/order.routes.ts:14-18`, `controllers/order.controller.ts:28-41, 57-85`, `services/order.service.ts:53-80`, `repositories/order.repository.ts:58-113`
- **Descripción:** todas las rutas de `/api/v1/orders` solo exigen un token válido de cualquier rol, incluido `cliente`, que cualquiera puede crear registrándose. No se usa `authorize`. Tampoco se comprueba que el pedido sea del usuario ni del restaurante del token (`user.restaurantId` no se usa nunca).
  - `GET /orders/:id` devuelve cualquier pedido, con `clientId`, mesa e ítems.
  - `GET /orders/active?restaurantId=X` lista los pedidos activos de cualquier restaurante.
  - `PATCH /orders/:orderId/items/:itemId/status` permite a cualquier usuario cambiar el estado de cualquier ítem.
  - `POST /orders` acepta `restaurantId` del body sin validarlo.
- **Explotación:** un atacante se registra, obtiene un token de `cliente` y lista los pedidos activos de otro restaurante. Después consulta pedidos ajenos por id y marca ítems como entregados o los devuelve a pendiente, sabotea la cocina.
- **Corrección:**
  - `authorize` por rol: personal del restaurante para activos y cambio de estado, y solo `cliente` para sus propios pedidos.
  - Filtrar siempre por `req.user.restaurantId` (salvo admin) y no aceptar `restaurantId` por query.
  - En `getById`, exigir `order.clientId === user.id` o pertenencia al restaurante.
  - Validar el `restaurantId` del body contra la base de datos.

### H-03 · Alta · Sin aislamiento entre restaurantes (platos, ingredientes)

- **Categoría:** A01
- **Archivos:** `routes/dish.routes.ts:14-18`, `routes/ingredient.routes.ts:15-16`, `routes/restaurant.routes.ts:15-16`, `controllers/dish.controller.ts:9-70`, `controllers/ingredient.controller.ts`, `services/dish.service.ts:48-78`, `services/ingredient.service.ts:39-65`, `models/dish.model.ts:33`
- **Descripción:** `authorize` solo comprueba el rol. Nunca se compara `req.params.restaurantId` con `req.user.restaurantId`. En las rutas `/:id`, el servicio hace `findById(id)` sin verificarlo contra el restaurante de la URL. `validateDishIngredient` tampoco comprueba que el ingrediente sea del mismo restaurante.
- **Explotación:**
  - Un `manager` del restaurante 1 hace `PUT` o `DELETE` sobre un plato del restaurante 2 usando el prefijo de su propio restaurante.
  - Puede crear platos en el restaurante de otro (`POST /restaurants/rest-2/dishes`), leer su inventario de ingredientes y enlazar ingredientes ajenos a sus platos.
- **Corrección:**
  - Middleware `requireSameRestaurant` que compare `params.restaurantId` con `user.restaurantId` (admin exento).
  - Consultar siempre por `(id, restaurantId)`: `WHERE id = ? AND restaurant_id = ?`, con 404 si no coincide.
  - Validar que los `ingredientId` pertenezcan al restaurante del plato.

### H-04 · Alta · Credenciales por defecto (contraseña = email) y sin política de contraseñas

- **Categorías:** A05, A07, A02, A09
- **Archivos:** `scripts/seed.ts:22-27, 49-56, 205-216`, `contexts/employee/application/RegisterClientUseCase.ts:38`, `contexts/employee/application/CreateEmployeeUseCase.ts:28`, `contexts/employee/infrastructure/BcryptAuthService.ts:9-11`
- **Descripción:**
  - El seed crea admin, managers, camareros, cocineros y clientes con la contraseña igual al email. El patrón está publicado en `README.md` y `CLAUDE.md`.
  - El seed no tiene guarda por entorno, así que `npm run seed` en un entorno expuesto deja un admin con credenciales conocidas. Además imprime las contraseñas por consola, donde pueden acabar en logs persistentes.
  - No hay validación de longitud ni complejidad. `bcrypt.hash('')` acepta cadena vacía y bcrypt trunca en 72 bytes sin límite máximo.
- **Explotación:** `POST /auth/login` con `admin@resttek.com` y esa misma contraseña devuelve un JWT de admin. Cualquier cliente puede registrarse con contraseña `""` o `"1"`.
- **Corrección:**
  - El seed debe negarse a ejecutarse con `NODE_ENV=production`, generar contraseñas aleatorias o leerlas de variables de entorno, y no imprimirlas.
  - Exigir entre 12 y 72 caracteres, idealmente cotejados con una lista de contraseñas filtradas, y forzar el cambio en el primer login.

### H-05 · Alta · Sin rate limiting: fuerza bruta en login y registro

- **Categorías:** A04, A07
- **Archivos:** `app.ts:16-17`, `contexts/employee/infrastructure/http/auth.routes.ts:6-7`
- **Descripción:** `POST /auth/login` y `POST /auth/register` son públicos. No hay `express-rate-limit`, bloqueo de cuenta, retardo progresivo ni CAPTCHA. Se pueden crear cuentas sin límite.
- **Explotación:** un script prueba `<email>/<email>` para todos los emails de empleados (patrón público, ver H-04) o hace credential stuffing sin restricción alguna.
- **Corrección:**
  - `express-rate-limit` por IP y por cuenta en `/auth/*`, con bloqueo temporal tras N fallos.
  - Alertas asociadas (ver H-08).

### H-06 · Alta · DoS por `quantity` sin validar al crear pedidos

- **Categorías:** A04, A08
- **Archivos:** `services/order.service.ts:26-37`, `controllers/order.controller.ts:7-25`, `repositories/order.repository.ts:50-55`
- **Descripción:** `for (let i = 0; i < item.quantity; i++)` crea un ítem por unidad y el repositorio hace un `INSERT` secuencial por cada uno. No se valida el tipo, el rango ni el tamaño del array `items`. Con `quantity: -5` se crea un pedido sin ítems. Un `"1e9"` como cadena también se coacciona.
- **Explotación:** cualquier cliente registrado envía `{"restaurantId":"rest-1","items":[{"dishId":"x","quantity":1000000000}]}`. El event loop se bloquea, la memoria se agota y la API deja de responder.
- **Corrección:**
  - Validar `quantity` como entero entre 1 y 50 y limitar `items.length`.
  - Guardar una sola fila por ítem usando la columna `quantity` que ya existe, dentro de una transacción.
  - Validar el esquema con zod o similar.

### H-07 · Alta · Dependencias con CVEs conocidos

- **Categoría:** A06
- **Archivos:** `packages/api/package.json`, `package-lock.json` (resultado de `npm audit --omit=dev`)
- **Descripción:**
  - `body-parser` 2.2.2 (usado por `express.json()` en `app.ts:17`), severidad alta. Un `limit` inválido desactiva el límite de tamaño y hay un DoS por bytes sobrantes tras un cuerpo comprimido. Explotable sin autenticación.
  - `qs` 6.15.0: DoS por límite de arrays y por `isBuffer`.
  - `proxy-addr`: suplantación de IP, crítica según npm. El impacto real es bajo ahora porque `trust proxy` no está activado, pero se volvería explotable tras un proxy.
  - Cadena de `sqlite3` 5.1.7 (`tar` crítica, `node-gyp`, `cacache`, etc.): son dependencias de instalación, no de runtime, y suponen riesgo de cadena de suministro. `npm audit` propone `sqlite3@6.0.1`, un cambio mayor.
  - `ip-address` y `semver` son transitivas y no alcanzables desde entrada de usuario en el código actual.
  - Sin avisos: `bcrypt`, `jsonwebtoken`, `cors` y `dotenv`.
- **Explotación:** enviar cuerpos comprimidos malformados a `POST /api/v1/auth/login` para agotar el proceso Node.
- **Corrección:**
  - Ejecutar `npm audit fix` y actualizar `express`, `body-parser` y `qs`.
  - Evaluar `sqlite3@6.x`.
  - Añadir `npm audit --omit=dev --audit-level=high` a CI.
- **Fuera de alcance:** el mismo audit marca como altos varios paquetes `@angular/*` 21.0–21.2.x (XSS, bypass de sanitización, DoS). Pertenecen a los frontends y conviene tratarlos aparte.

### H-08 · Alta · Ausencia total de logging de seguridad

- **Categoría:** A09
- **Archivos:** `contexts/shared/infrastructure/http/errorHandler.ts:15-37`, `contexts/shared/infrastructure/http/middlewares.ts:12-47`, `contexts/employee/application/LoginUseCase.ts`, `app.ts`, `controllers/order.controller.ts` (varios `catch`)
- **Descripción:** no hay logger HTTP ni de eventos de seguridad. Los únicos `console.*` están en `server.ts` y `seed.ts`.
  - No se registran logins fallidos, registros, creación de empleados, respuestas 401/403 ni cambios de rol.
  - El `errorHandler` devuelve 500 sin registrar el error, y los `catch` de `order.controller.ts` también lo tragan.
- **Explotación:** una fuerza bruta (H-05), un JWT forjado (H-01) o un abuso de endpoints admin no deja rastro ni genera alertas. No hay forma de reconstruir un incidente.
- **Corrección:**
  - Logger estructurado (pino) con `requestId`.
  - Registrar login ok/ko, registros, 401/403, operaciones sobre empleados y restaurantes y errores 500 con su stack en el servidor.
  - Tabla de auditoría para operaciones administrativas.

## Hallazgos de severidad media

### H-09 · Media · Sesiones sin revocación y claims del JWT sin revalidar

- **Categorías:** A01, A07
- **Archivos:** `contexts/employee/infrastructure/BcryptAuthService.ts:18`, `contexts/shared/infrastructure/http/middlewares.ts:25-26`
- **Descripción:** el JWT dura 8 h y no hay logout, lista de revocación, `jti`, refresh token ni endpoint de cambio o reset de contraseña. `authenticate` confía en `role` y `restaurantId` del token sin consultar la base de datos.
- **Explotación:** un empleado despedido, degradado, o con el token robado conserva el acceso con el rol antiguo hasta 8 horas.
- **Corrección:** access token de 10–15 min con refresh token rotatorio y revocable, un `tokenVersion` o `jti` en base de datos, endpoint de logout y comprobación del estado del usuario en el refresh.

### H-10 · Media · Enumeración de usuarios

- **Categorías:** A07, A04
- **Archivos:** `contexts/employee/application/RegisterClientUseCase.ts:33-36`, `contexts/employee/application/LoginUseCase.ts:29-33`
- **Descripción:**
  - `POST /auth/register` responde con un error distinto si el email ya existe.
  - El login devuelve antes de ejecutar `bcrypt.compare` cuando el email no existe, así que responde mucho más rápido (milisegundos frente a unos 60–100 ms) y delata qué cuentas existen.
  - El email no se normaliza y su comparación distingue mayúsculas, por lo que `Admin@resttek.com` y `admin@resttek.com` son cuentas distintas, lo que facilita la suplantación.
- **Explotación:** un atacante descubre qué emails de empleados existen y los ataca con fuerza bruta (H-05).
- **Corrección:** normalizar el email (trim y minúsculas) en un único punto, hacer siempre un `bcrypt.compare` contra un hash ficticio y responder de forma genérica en el registro.

### H-11 · Media · Lógica de pedidos sin validar y sin snapshot de precio

- **Categoría:** A04
- **Archivos:** `services/order.service.ts:21-80`, `repositories/order.repository.ts:143-161`, `config/database.ts:157-166`
- **Descripción:**
  - No se verifica que el `dishId` exista, esté disponible ni pertenezca al restaurante del pedido.
  - `order_items` no guarda el precio, se une en lectura desde `dishes`. Cambiar el precio de un plato reescribe el histórico de pedidos.
  - Las transiciones de estado son libres (de `entregado` a `pendiente`, saltos arbitrarios).
  - No se descuenta stock al pedir, y se pueden crear pedidos sin ítems.
- **Corrección:** validar plato, disponibilidad y restaurante al crear el pedido, guardar `unit_price` en `order_items`, implementar una máquina de estados con rol autorizado por transición y descontar o reservar stock.

### H-12 · Media · CORS totalmente abierto

- **Categoría:** A05
- **Archivo:** `app.ts:16` (`app.use(cors())`)
- **Descripción:** responde `Access-Control-Allow-Origin: *` para cualquier origen. Los tokens van por cabecera `Authorization`, no por cookie, así que no hay CSRF clásico, pero ninguna política limita los orígenes que pueden invocar la API desde un navegador.
- **Corrección:** lista blanca con los tres frontends, configurable por entorno.

### H-13 · Media · Sin cabeceras de seguridad (helmet) y `X-Powered-By` expuesto

- **Categoría:** A05
- **Archivo:** `app.ts` (y `package.json`, donde no está `helmet`)
- **Descripción:** faltan HSTS, `X-Content-Type-Options` y `Referrer-Policy`, entre otras, y se anuncia `X-Powered-By: Express`. `server.ts` escucha HTTP plano y no hay `trust proxy` configurado.
- **Corrección:** `app.use(helmet())`, `app.disable('x-powered-by')`, `trust proxy` y terminación TLS tras un proxy.

### H-14 · Media · Mensajes internos de error filtrados en pedidos

- **Categoría:** A05
- **Archivo:** `controllers/order.controller.ts:19-24, 62-66, 79-83`
- **Descripción:** el controlador no usa el `errorHandler` global y responde 400 con el `error.message` crudo de cualquier `Error`. Eso expone mensajes de SQLite (`FOREIGN KEY constraint failed`, que revela estructura) y errores de JavaScript (`request.items is not iterable`). `OrderNotFoundError` se mapea a 400 en lugar de 404.
- **Corrección:** delegar con `next(error)` en el `errorHandler`, enviar mensajes genéricos al cliente y registrar el detalle en el servidor.

## Hallazgos de severidad baja

### H-15 · Baja · Validación de entrada insuficiente

- **Categorías:** A03, A08
- **Archivos:** `services/dish.service.ts:100-121`, `services/ingredient.service.ts:84-102`, `services/restaurant.service.ts:105-134`, `controllers/restaurant.controller.ts:17,72`, `contexts/employee/infrastructure/http/EmployeeController.ts:38-40`
- **Descripción:**
  - Las validaciones comprueban vacíos, pero no tipos ni longitudes, y un string o `NaN` pasa a columnas `REAL`.
  - `logoUrl`, `notes`, `description` y `name` no tienen límite de longitud, y `logoUrl` no se valida como `https://`. Hay riesgo de XSS almacenado si algún frontend los renderiza sin escapar (no verificado, fuera de alcance).
  - Con un `Content-Type` distinto de JSON, `req.body` es `undefined` en Express 5 y las desestructuraciones lanzan un `TypeError`.
- **Nota positiva:** no hay inyección explotable. Todas las consultas usan parámetros `?`. El único SQL dinámico (`SqliteEmployeeRepository.findAll`) concatena un literal fijo. No hay `eval`, `child_process` ni deserialización insegura.
- **Corrección:** validación de esquema (zod o similar) con tipos, rangos y longitudes máximas, y `logoUrl` solo `https:`.

### H-16 · Baja · Datos de propietarios en endpoints públicos

- **Categoría:** A01
- **Archivos:** `routes/restaurant.public.routes.ts:13-14`, `controllers/restaurant.controller.ts:80-93`
- **Descripción:** `GET /public/restaurants` y `/public/restaurants/:id` devuelven sin autenticación `email`, `phone`, `ownerFirstName` y `ownerLastName`, lo que facilita la recolección masiva de datos de contacto.
- **Corrección:** DTO público con solo nombre, dirección y logo.

### H-17 · Baja · Listados sin tope de paginación

- **Categoría:** A04
- **Archivos:** `EmployeeController.ts:38-39`, `repositories/dish.repository.ts:42`, `repositories/ingredient.repository.ts:34`, `repositories/restaurant.repository.ts:35`, `repositories/order.repository.ts:89-113`
- **Descripción:** `limit` no tiene máximo ni mínimo (un valor negativo equivale a sin límite en SQLite). `findAll` de restaurantes, expuesto sin autenticación, devuelve todo. Los pedidos activos hacen N+1 consultas.
- **Corrección:** limitar `limit` entre 1 y 100 y paginar los endpoints públicos.

### H-18 · Baja · Borrado bloqueado por claves foráneas produce 500

- **Categoría:** A04
- **Archivos:** `repositories/dish.repository.ts:80-83`, `repositories/ingredient.repository.ts:57-59`, `config/database.ts:164-165`
- **Descripción:** con `PRAGMA foreign_keys = ON`, borrar un plato referenciado por `order_items` o un ingrediente usado en `dish_ingredients` lanza un error de SQLite sin tratar. Es un fallo de diseño del ciclo de vida de datos (no hay soft delete).
- **Corrección:** soft delete o `ON DELETE` coherente, y responder 409.

### H-19 · Baja · `jwt.verify` sin algoritmos fijados y payload sin validar

- **Categorías:** A02, A08
- **Archivo:** `contexts/shared/infrastructure/http/middlewares.ts:25-26`
- **Descripción:** `jwt.verify(token, JWT_SECRET)` no fija `algorithms`. Con secreto string, `jsonwebtoken` 9 ya restringe a HS*, así que hoy no es un bypass, pero es defensa en profundidad. `req.user` se tipa como `any` y no se valida la forma del payload.
- **Corrección:** `algorithms: ['HS256']` y validar el payload decodificado.

### H-20 · Baja · Sin automatización de auditoría de dependencias y `npx` sin versión fijada

- **Categorías:** A06, A08
- **Archivos:** raíz del repo, `.mcp.json`
- **Descripción:** no hay `.github/`, Dependabot, Renovate ni script de audit. Todas las dependencias usan rangos `^`. El lockfile sí incluye hashes de integridad. `.mcp.json` ejecuta `npx -y @modelcontextprotocol/server-slack` sin versión fijada, de modo que se descarga y ejecuta código sin verificar. Es tooling del repositorio, no de la API.
- **Corrección:** Dependabot o Renovate, un job de CI con `npm ci` y `npm audit`, y fijar la versión en `npx`.

### H-21 · Baja · Otros puntos de configuración

- **Categoría:** A05
- **Archivos:** `config/database.ts:13-19`, `app.ts:17`, `server.ts:4`
- **Descripción:**
  - `NODE_ENV` por defecto es `development`.
  - La base de datos (`resttek.db`) vive dentro del árbol de código, sin cifrar. Está ignorada por git.
  - El límite de `express.json()` es el de por defecto (100 KB) y conviene fijarlo explícitamente.
  - `PORT` no se valida.
- **Corrección:** fijar el entorno de forma explícita, ubicar la base de datos fuera del código en despliegues reales y configurar el límite del body.

---

## Sin hallazgos

- **A10 SSRF:** la API no realiza peticiones salientes (sin `fetch`, `axios`, `http.request` ni redirecciones), y las dependencias de runtime tampoco. Nota informativa: `restaurant.logoUrl` se guarda sin validar esquema ni dominio, pero el servidor nunca lo solicita. Ver H-15.
- **Mass assignment:** los controladores extraen campos explícitos y `register` fuerza `role: 'cliente'` y `restaurantId: null`. Las rutas de empleados están correctamente restringidas a `admin`.
- **Exposición de hashes:** ninguna respuesta incluye el hash de contraseña.

## Orden de actuación recomendado

1. H-01, H-04 y H-05 juntos: cierran la vía más corta a una toma de control de la cuenta admin (secreto JWT, credenciales por defecto y fuerza bruta).
2. H-02 y H-03: cierran el acceso cruzado entre usuarios y restaurantes.
3. H-06 y H-07: eliminan los vectores de denegación de servicio.
4. H-08: añade visibilidad para detectar el resto.
5. Los hallazgos medios y bajos en el orden de la tabla.
