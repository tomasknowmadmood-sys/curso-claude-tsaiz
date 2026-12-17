<!-- resttek-plan: 20261217-5-gestion-mesas-restaurante -->

# Gestión de mesas del restaurante

## Metadatos

| Campo       | Valor                                         |
|-------------|-----------------------------------------------|
| Plan        | `20261217-5-gestion-mesas-restaurante` |
| Rama git    | `5-gestion-mesas-restaurante`         |
| Issue       | #5                                |
| Fecha       | 2026-12-17                                |
| Tipo        | feat |
| Aplicaciones afectadas | api, web-admin, web-empleados, web-clientes |
| Estado      | En curso                                      |

## Tarea

Introducir el concepto de **mesa** en Resttek. El administrador gestiona las mesas de cada restaurante (CRUD con número, descripción, capacidad y estado `libre`/`ocupada`/`reservada`). El cliente, al entrar en un restaurante, ve el plano de mesas del local y, o bien indica el número de comensales y elige una mesa libre con capacidad suficiente, o bien introduce su código de reserva para que se le asigne la mesa reservada; al pulsar "Continuar a la carta", la mesa pasa a `ocupada` y accede a la carta, y su pedido se envía asociado a esa mesa. La pantalla del cliente debe reproducir el diseño de [docs/Diseño_mesas_web-clientes.png](../docs/Diseño_mesas_web-clientes.png). Los empleados ven el estado de todas las mesas, pueden cambiarlo y ven el estado de los pedidos de las mesas ocupadas.

## Contexto

Hoy no existen mesas: la tabla `orders` tiene una columna `table_id` libre (texto opcional, sin FK) y `web-clientes` siempre envía `tableId: null` al crear el pedido. El cliente pasa directamente del listado de restaurantes a la carta (`/restaurants/:id`). En `web-empleados` solo hay vistas de pedidos (Cocina, Barra, Salón) basadas en `GET /orders/active`, y en `web-admin` cada restaurante tiene Platos, Ingredientes y Empleados.

`ingredient` es el dominio por capas más parecido a lo que se pide (CRUD anidado bajo `/restaurants/:restaurantId/...`), así que sirve de plantilla en API y en `web-admin`.

**Diseño de la pantalla de selección de mesa (web-clientes)** — [docs/Diseño_mesas_web-clientes.png](../docs/Diseño_mesas_web-clientes.png), tema oscuro:

- Enlace "← Volver a restaurantes", nombre del restaurante como título y subtítulo "<dirección> · Elige dónde vas a sentarte antes de pedir".
- A la derecha del título, indicador de pasos: **Restaurante** (✓ completado) — **2 Mesa** (activo) — **3 Carta**.
- Selector segmentado con dos pestañas: "Elegir una mesa libre" e "Tengo una reserva" (iconos de mesa y calendario).
- Tarjeta "Introduce tu código de reserva" (texto: "Lo encontrarás en el correo o SMS de confirmación. Te asignaremos automáticamente la mesa reservada.", campo "Código de reserva" con placeholder `Ej. RT-4821` y botón verde "Validar código").
- Leyenda: Libre (borde verde), Reservada (borde ámbar discontinuo), Ocupada (gris), Tu mesa (verde relleno).
- Tarjeta "Mesas del restaurante" con contador "16 mesas · 9 libres" y una rejilla de 4 columnas. Cada mesa es un rectángulo con "M<número>" y el icono de persona con la capacidad, puntos de asiento arriba y abajo (tantos como la capacidad, repartidos), ancho proporcional a la capacidad y etiqueta de estado debajo (verde "Libre", ámbar "Reservada", gris "Ocupada").
- Columna derecha: panel "Tu mesa" con estado vacío (borde discontinuo, icono de mesa y "Valida tu código y te asignaremos la mesa reservada.") y botón "Continuar a la carta" deshabilitado hasta tener mesa.

**Archivos implicados**

- [packages/api/src/config/database.ts](../packages/api/src/config/database.ts) — migraciones `CREATE TABLE IF NOT EXISTS`; aquí va la nueva tabla `tables`.
- [packages/api/src/models/ingredient.model.ts](../packages/api/src/models/ingredient.model.ts) — patrón de tipo unión + `normalizeX()`.
- [packages/api/src/repositories/ingredient.repository.ts](../packages/api/src/repositories/ingredient.repository.ts) — patrón interfaz + `Sqlite*Repository` con alias SQL.
- [packages/api/src/repositories/mocks/MockIngredientRepository.ts](../packages/api/src/repositories/mocks/MockIngredientRepository.ts) — patrón de doble de test.
- [packages/api/src/services/ingredient.service.ts](../packages/api/src/services/ingredient.service.ts) y su `.test.ts` — patrón de servicio con `buildX()` y tests con mock.
- [packages/api/src/controllers/ingredient.controller.ts](../packages/api/src/controllers/ingredient.controller.ts) — patrón de controlador con `next(error)` y `toJSON()`.
- [packages/api/src/routes/ingredient.routes.ts](../packages/api/src/routes/ingredient.routes.ts) — composición de dependencias y `authorize()`.
- [packages/api/src/app.ts](../packages/api/src/app.ts) — montaje de routers.
- [packages/api/src/errors/DomainErrors.ts](../packages/api/src/errors/DomainErrors.ts) y [packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts](../packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts) — errores de dominio y su mapeo a HTTP.
- [packages/api/src/scripts/seed.ts](../packages/api/src/scripts/seed.ts) — datos de prueba (`rest-1`, `rest-2`).
- [packages/web-admin/src/app/features/ingredients/](../packages/web-admin/src/app/features/ingredients/) — feature plantilla (models, services, store, pages, routes).
- [packages/web-admin/src/app/app.routes.ts](../packages/web-admin/src/app/app.routes.ts), [shell.component.html](../packages/web-admin/src/app/core/layout/shell.component.html) y [restaurant-dashboard.component.html](../packages/web-admin/src/app/features/restaurants/pages/restaurant-dashboard/restaurant-dashboard.component.html) — navegación del restaurante.
- [packages/web-empleados/src/app/app.routes.ts](../packages/web-empleados/src/app/app.routes.ts), [shell.component.ts](../packages/web-empleados/src/app/core/layout/shell.component.ts)/[.html](../packages/web-empleados/src/app/core/layout/shell.component.html) — rutas y permisos por rol.
- [packages/web-empleados/src/app/features/orders/store/order.store.ts](../packages/web-empleados/src/app/features/orders/store/order.store.ts) — pedidos activos con polling (se reutiliza para ver los pedidos por mesa).
- [packages/web-clientes/src/app/app.routes.ts](../packages/web-clientes/src/app/app.routes.ts), [restaurant-list.component.ts](../packages/web-clientes/src/app/features/restaurants/restaurant-list.component.ts), [restaurant-menu.component.ts](../packages/web-clientes/src/app/features/menu/restaurant-menu.component.ts), [cart.component.ts](../packages/web-clientes/src/app/features/cart/cart.component.ts), [core/services/order.service.ts](../packages/web-clientes/src/app/core/services/order.service.ts), [core/store/cart.store.ts](../packages/web-clientes/src/app/core/store/cart.store.ts) — flujo del cliente.
- [packages/web-shared/src/lib/styles/base.css](../packages/web-shared/src/lib/styles/base.css) y [packages/web-clientes/src/styles.css](../packages/web-clientes/src/styles.css) — variables de color y estilos base que debe usar la pantalla nueva (solo lectura: no se modifican).

**Documentación y convenciones a respetar**

- [docs/arquitectura/arquitectura-api.md](../docs/arquitectura/arquitectura-api.md): `table` es un dominio **por capas** (models/repositories/services/controllers/routes), interfaz de repositorio **sin** prefijo `I` en el mismo fichero que su implementación, validaciones en `buildTable()` del servicio, imports con alias y extensión `.js`, controlador que delega en `errorHandler` con `next(error)`.
- [docs/dominio/modelo-datos.md](../docs/dominio/modelo-datos.md): columnas `snake_case`, propiedades `camelCase` con alias SQL, IDs `crypto.randomUUID()`, fechas ISO 8601.
- [docs/arquitectura/arquitectura-frontend.md](../docs/arquitectura/arquitectura-frontend.md): patrón Store con signals + `firstValueFrom` en `web-admin`/`web-empleados`; en `web-clientes` servicios en `core/`, componentes sueltos en `features/` que hacen `.subscribe()`.
- Tests con Vitest junto al código; los frontends se verifican con su build.
- Código en inglés, textos de UI y documentación en español.

## Alcance

**Incluido**

- Tabla `tables` en SQLite y dominio `table` completo en la API (CRUD, cambio de estado, código de reserva, ocupar mesa libre, canjear código de reserva) con tests.
- Código de reserva mínimo: al poner una mesa en `reservada` la API genera un código `RT-NNNN`; el cliente lo usa para que se le asigne esa mesa.
- Mesas de ejemplo en el seed (las 16 del diseño en `rest-1`).
- CRUD de mesas en `web-admin` dentro de cada restaurante, mostrando el código de las reservadas.
- Pantalla "Mesas" en `web-empleados`: estado de cada mesa, código de reserva, cambio de estado y pedidos activos de las mesas ocupadas.
- Pantalla de selección de mesa en `web-clientes` **idéntica al diseño** (pasos, pestañas, leyenda, plano de mesas, panel "Tu mesa"), con las dos vías (mesa libre por comensales y código de reserva); el pedido se envía con el `tableId` de la mesa.
- Actualización de la documentación (`docs/`).

**Fuera de alcance**

- Liberar la mesa automáticamente al entregar/pagar el pedido (la liberan los empleados a mano).
- Gestión completa de reservas (fecha, hora, nombre, comensales) y envío del código por correo o SMS: el código se ve en web-admin y web-empleados y se comunica por otros medios.
- Validar en `POST /orders` que el `tableId` exista y pertenezca al restaurante, o convertir `orders.table_id` en FK.
- Comprobar que el empleado pertenece al restaurante de la URL (las rutas existentes tampoco lo hacen).
- Bloqueo/concurrencia más allá de comprobar el estado de la mesa al ocuparla.
- Posición libre de las mesas en el plano (se dibujan en rejilla ordenadas por número).
- Cambiar los estilos globales de `web-shared` o del resto de pantallas de `web-clientes`.
- Tests de integración HTTP y tests unitarios de frontend.

## Reparto por aplicación

| Grupo | Paquete | Depende de | ¿Paralelizable? |
|-------|---------|------------|-----------------|
| Base  | `docs/` (contrato de la API documentado) | — | No (se hace primero) |
| api | `packages/api` | Base | Sí |
| web-admin | `packages/web-admin` | Base (contrato) | Sí |
| web-empleados | `packages/web-empleados` | Base (contrato) | Sí |
| web-clientes | `packages/web-clientes` | Base (contrato) | Sí |

Los tres frontends se implementan contra el contrato fijado en Base, sin esperar a la API. La comprobación manual extremo a extremo se hace en **Integración y verificación**.

### Contrato de la API (fijado en Base)

Modelo `Table` (JSON):

```json
{
  "id": "uuid",
  "restaurantId": "rest-1",
  "number": 4,
  "description": "Terraza, junto a la ventana",
  "capacity": 4,
  "status": "reservada",
  "reservationCode": "RT-4821",
  "createdAt": "2026-12-17T10:00:00.000Z",
  "updatedAt": "2026-12-17T10:00:00.000Z"
}
```

- `number`: entero ≥ 1, único por restaurante. `description`: texto o `null`. `capacity`: entero ≥ 1. `status`: `libre` | `ocupada` | `reservada` (por defecto `libre`).
- `reservationCode`: `RT-` + 4 dígitos, único entre las mesas reservadas del restaurante. Lo genera la API al pasar la mesa a `reservada` (si ya lo era, se conserva) y lo pone a `null` al pasar a cualquier otro estado. No se envía en el cuerpo de las peticiones. **A un usuario con rol `cliente` siempre se le devuelve `null`.**

Endpoints, todos bajo `/api/v1/restaurants/:restaurantId/tables`:

| Método | Ruta | Roles | Cuerpo | Respuesta |
|--------|------|-------|--------|-----------|
| `GET` | `/` | autenticado (incluye cliente) | — | 200 `Table[]` ordenado por `number` (todas las mesas, cualquier estado) |
| `GET` | `/reservations/:code` | autenticado (incluye cliente) | — | 200 `Table` reservada con ese código (sin distinguir mayúsculas) / 404 |
| `GET` | `/:id` | admin, manager, camarero, cocinero | — | 200 `Table` / 404 |
| `POST` | `/` | admin, manager | `{ number, description?, capacity, status? }` | 201 `Table` / 400 |
| `PUT` | `/:id` | admin, manager | `{ number, description, capacity, status }` | 200 `Table` / 400 / 404 |
| `DELETE` | `/:id` | admin, manager | — | 204 / 404 / 409 si la mesa está `ocupada` |
| `PATCH` | `/:id/status` | admin, manager, camarero | `{ status }` | 200 `Table` / 400 / 404 |
| `POST` | `/:id/occupy` | autenticado (incluye cliente) | — | 200 `Table` con `status = ocupada` / 404 / 409 si no está `libre` |
| `POST` | `/reservations/:code/claim` | autenticado (incluye cliente) | — | 200 `Table` con `status = ocupada` y `reservationCode = null` / 404 si no hay mesa reservada con ese código |

Errores (formato del `errorHandler`: `{ error, message }`): `TableNotFoundError` y `ReservationNotFoundError` → 404; `TableNotAvailableError` y `TableOccupiedError` → **409**; `InvalidTableNumberError`, `InvalidTableCapacityError`, `InvalidTableStatusError`, `DuplicatedTableNumberError` → 400.

Pedidos: sin cambios en la API. El cliente envía en `POST /api/v1/orders` el `id` de la mesa en `tableId`; en `web-empleados` se cruzan `Order.tableId` con `Table.id`.

## Tareas

### Base — Contrato y documentación

- [x] **T1** — Documentar la tabla `tables` (columnas incluida `reservation_code`, restricción `UNIQUE(restaurant_id, number)`, FK a `restaurants`), añadirla al diagrama ER y a la tabla de relaciones, y aclarar que `orders.table_id` guarda el `id` de una mesa (docs/dominio/modelo-datos.md)
- [x] **T2** — Añadir la sección "Mesas" con los endpoints y reglas del contrato (código de reserva, ocultarlo al cliente), `table` a la lista de dominios por capas, `normalizeTableStatus()` a la tabla de conceptos, `TableNotFoundError`/`ReservationNotFoundError` a los 404 y el nuevo 409 de `TableNotAvailableError`/`TableOccupiedError` (docs/arquitectura/arquitectura-api.md)
- [x] **T3** — Añadir Mesa, Comensales, Código de reserva y estados de mesa al glosario, y reflejar las nuevas features (`tables` en web-admin y web-empleados; selección de mesa y `TableSelectionStore` en web-clientes) (docs/dominio/glosario.md, docs/arquitectura/arquitectura-frontend.md)

### App: api (`packages/api`)

- [x] **T4** — Añadir los errores `TableNotFoundError`, `ReservationNotFoundError`, `TableNotAvailableError`, `TableOccupiedError`, `InvalidTableNumberError`, `InvalidTableCapacityError`, `InvalidTableStatusError` y `DuplicatedTableNumberError`; mapear los dos primeros a 404 y `TableNotAvailableError`/`TableOccupiedError` a 409 con una lista `CONFLICT_ERRORS` (src/errors/DomainErrors.ts, src/contexts/shared/infrastructure/http/errorHandler.ts)
- [x] **T5** — Escribir los tests de `normalizeTableStatus` (válidos, mayúsculas/espacios, inválido, vacío) y de `generateReservationCode` (formato `RT-\d{4}`) (src/services/table.service.test.ts)
- [x] **T6** — Crear el modelo `Table` (con `reservationCode`), el tipo `TableStatusType`, `normalizeTableStatus()` y `generateReservationCode()` (src/models/table.model.ts)
- [x] **T7** — Añadir `CREATE TABLE IF NOT EXISTS tables (...)` con `reservation_code`, `UNIQUE(restaurant_id, number)` y FK a `restaurants` en `runInitialMigrations()` (src/config/database.ts)
- [x] **T8** — Escribir los tests del repositorio SQLite en memoria: guardar/actualizar, `findById`, `findByRestaurantId` ordenado por número, `findByRestaurantAndNumber`, `findByReservationCode(restaurantId, code)` y `delete` (src/repositories/table.repository.test.ts)
- [x] **T9** — Implementar la interfaz `TableRepository` y `SqliteTableRepository` con esos métodos (src/repositories/table.repository.ts)
- [x] **T10** — Crear `MockTableRepository` (src/repositories/mocks/MockTableRepository.ts)
- [x] **T11** — Escribir los tests de `TableService.create/update/delete/findById/findByRestaurantId`: estado por defecto `libre`, número y capacidad enteros ≥ 1, número duplicado en el mismo restaurante (permitido en otro), 404 al actualizar/borrar inexistente, borrar `ocupada` lanza `TableOccupiedError` y no la borra (sí `libre`/`reservada`), crear/actualizar a `reservada` genera código único y a otro estado lo limpia (src/services/table.service.test.ts)
- [x] **T12** — Implementar esos métodos de `TableService` con DTOs y validaciones y reglas del código en `buildTable()` (src/services/table.service.ts)
- [x] **T13** — Escribir los tests de `updateStatus` (mismas reglas del código), `occupy` (libre → ocupada; ocupada/reservada → `TableNotAvailableError`; mesa de otro restaurante → `TableNotFoundError`), `findByReservationCode` y `claimReservation` (código válido sin distinguir mayúsculas → ocupada y código a `null`; código inexistente o de otro restaurante → `ReservationNotFoundError`) (src/services/table.service.test.ts)
- [x] **T14** — Implementar `updateStatus`, `occupy`, `findByReservationCode` y `claimReservation` en `TableService` (src/services/table.service.ts)
- [x] **T15** — Crear `TableController` con `create`, `getAll`, `getById`, `update`, `delete`, `updateStatus`, `occupy`, `getByReservationCode`, `claimReservation` y `toJSON(table, role)`, que devuelve `reservationCode: null` si `req.user.role === 'cliente'` (src/controllers/table.controller.ts)
- [x] **T16** — Crear el router con los roles del contrato (rutas `/reservations/...` antes de `/:id`) y montarlo en `/api/v1/restaurants/:restaurantId/tables` (src/routes/table.routes.ts, src/app.ts)
- [x] **T17** — Sembrar mesas con `INSERT OR IGNORE` e IDs fijos: en `rest-1` las 16 del diseño (M1–M16 con capacidades 2,2,4,4,6,2,4,8,2,3,4,6,1,1,1,3; ocupadas M2, M8, M11, M14; reservadas M4, M7, M12 con códigos `RT-4821`, `RT-4822`, `RT-4823`; el resto libres) y 4 libres en `rest-2` (src/scripts/seed.ts)

### App: web-admin (`packages/web-admin`)

- [x] **T18** — Crear el modelo `Table`, `TableStatus`, `CreateTableDto`/`UpdateTableDto` y `TableService` HTTP (src/app/features/tables/models/table.model.ts, src/app/features/tables/services/table.service.ts)
- [x] **T19** — Crear `TableStore` con `loadByRestaurant`, `create`, `update`, `delete` siguiendo `IngredientStore` (src/app/features/tables/store/table.store.ts)
- [x] **T20** — Crear la página de listado: tabla con número, descripción, capacidad, estado (badge) y código de reserva, botones editar/borrar con confirmación (borrar deshabilitado con aviso "No se puede borrar una mesa ocupada" si está `ocupada`, y mensaje de error si la API responde 409) y "Nueva mesa" (src/app/features/tables/pages/table-list/)
- [x] **T21** — Crear el formulario de alta/edición con validación (número y capacidad ≥ 1, estado obligatorio) y mensajes de error de la API (src/app/features/tables/pages/table-form/)
- [x] **T22** — Añadir `TABLE_ROUTES`, montarlas en `restaurants/:restaurantId/tables`, enlace "Mesas" en el sidebar y tarjeta en el dashboard del restaurante (src/app/features/tables/tables.routes.ts, src/app/app.routes.ts, src/app/core/layout/shell.component.html, src/app/features/restaurants/pages/restaurant-dashboard/restaurant-dashboard.component.html)
- [x] **T23** — Verificar con `npm run build -w @resttek/web-admin`

### App: web-empleados (`packages/web-empleados`)

- [x] **T24** — Crear el modelo `Table`/`TableStatus` y `TableService` con `getAll(restaurantId)` y `updateStatus(restaurantId, id, status)` (src/app/features/tables/models/table.model.ts, src/app/features/tables/services/table.service.ts)
- [x] **T25** — Crear `TableStore` con `loadTables`, `updateStatus` (actualiza en memoria con la respuesta, que trae el código) y `startPolling`/`stopPolling` cada 30 s como `OrderStore` (src/app/features/tables/store/table.store.ts)
- [x] **T26** — Crear `MesasComponent`: arranca el polling de mesas y de `OrderStore`, y expone un `computed` que asocia a cada mesa ocupada sus pedidos activos (`order.tableId === table.id`) (src/app/features/tables/pages/mesas/mesas.component.ts)
- [x] **T27** — Maquetar la pantalla: rejilla de mesas con número, capacidad y estado por color (mismos colores que el diseño de clientes), código de reserva en las reservadas, selector para cambiar el estado y, en las ocupadas, los ítems de sus pedidos con su badge de estado (src/app/features/tables/pages/mesas/mesas.component.html, .css)
- [x] **T28** — Añadir la ruta `mesas` y el enlace "Mesas" en el sidebar para `camarero` y `manager` (`canSeeMesas`) (src/app/app.routes.ts, src/app/core/layout/shell.component.ts, src/app/core/layout/shell.component.html)
- [x] **T29** — Verificar con `npm run build -w @resttek/web-empleados`

### App: web-clientes (`packages/web-clientes`)

- [ ] **T30** — Crear el modelo `Table` y `TableService` con `getAll(restaurantId)`, `occupy(restaurantId, tableId)`, `getByReservationCode(restaurantId, code)` y `claimReservation(restaurantId, code)` (src/app/core/models/table.model.ts, src/app/core/services/table.service.ts)
- [ ] **T31** — Crear `TableSelectionStore` (mesa asignada: `restaurantId`, `tableId`, `tableNumber`), persistida en `sessionStorage`, con `select()`, `clear()` y `hasTableFor(restaurantId)` (src/app/core/store/table-selection.store.ts)
- [ ] **T32** — Crear la lógica de `TableSelectionComponent`: carga restaurante y mesas; signals `mode` (`'free' | 'reservation'`), `guests` (por defecto 2), `selectedTable`, `reservationCode`; `computed` de mesas seleccionables (`libre` y `capacity >= guests`) y de contadores ("N mesas · M libres"); `validateCode()` (GET por código → mesa asignada o error "Código no válido"); `continue()` que llama a `occupy` o a `claimReservation` según el modo, guarda la selección y navega a la carta; en 409/404 muestra el error y recarga las mesas (src/app/features/tables/table-selection.component.ts)
- [ ] **T33** — Maquetar la cabecera según el diseño: "← Volver a restaurantes", título, subtítulo "<dirección> · Elige dónde vas a sentarte antes de pedir", indicador de pasos Restaurante ✓ / 2 Mesa / 3 Carta y selector segmentado "Elegir una mesa libre" / "Tengo una reserva" con iconos Lucide (src/app/features/tables/table-selection.component.ts)
- [ ] **T34** — Maquetar el cuerpo según el diseño: tarjeta de la pestaña activa ("¿Cuántos sois?" con campo numérico, o "Introduce tu código de reserva" con texto de ayuda, campo `Ej. RT-4821` y botón "Validar código"), leyenda de estados, tarjeta "Mesas del restaurante" con contador y rejilla de mesas (M<n>, icono persona + capacidad, puntos de asiento arriba/abajo, etiqueta de estado) y panel lateral "Tu mesa" con estado vacío/mesa elegida y botón "Continuar a la carta" (src/app/features/tables/table-selection.component.ts)
- [ ] **T35** — Aplicar los estilos del diseño: layout de dos columnas (rejilla + panel lateral fijo), rejilla de 4 columnas, ancho de mesa según capacidad, colores por estado (libre verde, reservada ámbar discontinuo, ocupada gris atenuada, "Tu mesa" verde relleno), mesas no seleccionables atenuadas, foco y hover accesibles, y apilado en móvil; usando las variables de `base.css` (src/app/features/tables/table-selection.component.ts)
- [ ] **T36** — Añadir la ruta `restaurants/:id/table`, apuntar las tarjetas del listado a ella y hacer que la carta redirija a la selección si no hay mesa para ese restaurante; mostrar "Mesa N" en la cabecera de la carta (src/app/app.routes.ts, src/app/features/restaurants/restaurant-list.component.ts, src/app/features/menu/restaurant-menu.component.ts)
- [ ] **T37** — Enviar el `tableId` de la mesa elegida en `createOrder` y mostrar la mesa en el carrito (src/app/core/services/order.service.ts, src/app/features/cart/cart.component.ts)
- [ ] **T38** — Verificar con `npm run build -w @resttek/web-clientes` y comparar la pantalla con [docs/Diseño_mesas_web-clientes.png](../docs/Diseño_mesas_web-clientes.png) (con el seed, `rest-1` debe verse igual: 16 mesas · 9 libres)

### Integración y verificación

- [ ] **T39** — Ejecutar `npm test` y los builds de `web-admin`, `web-empleados` y `web-clientes`, y comprobar que pasan
- [ ] **T40** — Tras `npm run seed`, comprobar a mano el flujo completo: alta de mesa en web-admin (`admin@resttek.com`); en web-clientes, elegir mesa libre y pedir, y canjear el código `RT-4821`; en web-empleados (`camarero1@resttek.com`) ver las mesas ocupadas con su pedido y cambiar el estado a `libre`

## Criterios de aceptación

- [ ] **CA1** — `POST /api/v1/restaurants/rest-1/tables` como admin o manager con `{ number, capacity }` devuelve 201 con la mesa en estado `libre`; con un camarero o cliente devuelve 403.
- [ ] **CA2** — Crear una mesa con un número ya usado en el mismo restaurante, o con número/capacidad < 1, devuelve 400 con el error correspondiente.
- [ ] **CA3** — `GET /api/v1/restaurants/rest-1/tables` como cliente devuelve todas las mesas con su estado y `reservationCode: null`; como admin incluye el código de las reservadas.
- [ ] **CA4** — Pasar una mesa a `reservada` genera un código `RT-NNNN`; pasarla a `libre` u `ocupada` lo elimina.
- [ ] **CA5** — `POST .../tables/:id/occupy` sobre una mesa libre devuelve 200 con `status: ocupada`; sobre una ocupada o reservada devuelve 409.
- [ ] **CA6** — `POST .../tables/reservations/RT-4821/claim` (tras el seed) devuelve 200 con la mesa M4 `ocupada`; un código inexistente devuelve 404.
- [ ] **CA7** — `PATCH .../tables/:id/status` como camarero cambia el estado (200); un estado no válido devuelve 400.
- [ ] **CA8** — `DELETE .../tables/:id` sobre una mesa `ocupada` devuelve 409 y la mesa sigue existiendo; en web-admin el botón de borrar de una mesa ocupada está deshabilitado.
- [ ] **CA9** — En web-admin, dentro de un restaurante, aparece "Mesas" y se pueden crear, editar y borrar mesas, viendo el código de las reservadas.
- [ ] **CA10** — En web-clientes, al entrar en "Restaurante El Gourmet" se ve la pantalla del diseño (pasos, pestañas, leyenda, plano "16 mesas · 9 libres" y panel "Tu mesa") con los mismos colores y disposición.
- [ ] **CA11** — En la pestaña "Elegir una mesa libre", solo se pueden seleccionar mesas libres con capacidad ≥ comensales; la elegida se marca como "Tu mesa", y "Continuar a la carta" lleva a la carta con "Mesa N" visible y la mesa pasa a `ocupada`.
- [ ] **CA12** — En la pestaña "Tengo una reserva", un código válido asigna su mesa en el panel "Tu mesa" y "Continuar a la carta" la ocupa; un código no válido muestra un error.
- [ ] **CA13** — El pedido confirmado desde el carrito se guarda con el `tableId` de la mesa asignada.
- [ ] **CA14** — En web-empleados, un camarero o manager ve la pantalla "Mesas" con el estado y el código de reserva de todas las mesas, puede cambiar el estado y en cada mesa ocupada ve los ítems de sus pedidos activos con su estado.
- [ ] **CA15** — Todos los tests existentes y nuevos pasan y los tres frontends compilan.

## Dudas para el usuario

1. **¿Quién libera la mesa? ¿Debe liberarse sola cuando todos los ítems del pedido están `entregado`?**
   - Suposición actual: la liberan los empleados a mano desde "Mesas"; no hay liberación automática.
   - Respuesta: de acuerdo con la suposición, la liberan los empleados a mano.
2. **¿Qué roles de empleado ven la pantalla "Mesas"?**
   - Suposición actual: `camarero` y `manager` (como Salón y Barra); `cocinero` no.
   - Respuesta: de acuerdo con la suposición, `camarero` y `manager`.
3. **¿El manager también puede hacer el CRUD de mesas, o solo el admin?**
   - Suposición actual: admin y manager (como con los platos).
   - Respuesta: de acuerdo con la suposición, admin y manager.
4. **¿Se puede borrar una mesa que está `ocupada`?**
   - Suposición actual: sí, sin restricción (como el resto de borrados del proyecto).
   - Respuesta: **no**. Una mesa ocupada no se puede borrar: la API responde 409 (`TableOccupiedError`) y web-admin deshabilita el botón de borrar.
5. **¿Cómo se generan y comunican los códigos de reserva de la pestaña "Tengo una reserva"?**
   - Suposición actual: la API genera un código `RT-NNNN` al poner una mesa en `reservada` (desde web-admin o web-empleados), se muestra allí y el restaurante lo comunica al cliente por su cuenta; no hay gestión de reservas con fecha/hora ni envío por correo/SMS.
   - Respuesta: _pendiente_
6. **¿Dónde indica el cliente el número de comensales? (el diseño solo muestra la pestaña "Tengo una reserva")**
   - Suposición actual: en la pestaña "Elegir una mesa libre", con una tarjeta "¿Cuántos sois?" del mismo estilo que la del código de reserva (por defecto 2); las mesas sin capacidad suficiente se ven atenuadas y no se pueden elegir.
   - Respuesta: _pendiente_

## Decisiones tomadas por el agente

- **Dominio por capas, no hexagonal** — la documentación reserva hexagonal+DDD a `employee`; `table` sigue el patrón de `ingredient`.
- **Nombre de la tabla SQL `tables`** — consistente con el resto (plural en inglés); al ser una tabla nueva, `CREATE TABLE IF NOT EXISTS` la crea en bases existentes sin borrar `resttek.db`.
- **`number` único por restaurante** — evita dos "M3" en el mismo local; se refuerza con `UNIQUE(restaurant_id, number)` y con validación en el servicio.
- **El cliente ve todas las mesas (`GET /` abierto a cualquier usuario autenticado)** — el diseño dibuja el plano completo con ocupadas y reservadas; sustituye al endpoint `/available` del borrador anterior y el filtrado por comensales se hace en el cliente. El código de reserva se oculta al rol `cliente` para que no pueda canjear reservas ajenas.
- **Código de reserva como columna de la mesa, no como tabla de reservas** — es lo mínimo para que funcione la pestaña "Tengo una reserva" del diseño sin construir un sistema de reservas, que no pide la issue.
- **Validar el código no ocupa la mesa; "Continuar a la carta" sí** — el diseño separa "Validar código" de "Continuar a la carta", y la issue dice que la mesa se ocupa al continuar. Por eso hay un `GET` de consulta y un `POST .../claim`.
- **Ocupar una mesa libre es una acción propia (`POST /:id/occupy`) y no un `PATCH` de estado** — el cliente solo puede ocupar mesas libres (409 si no), sin permiso para cambiar estados arbitrariamente.
- **Borrar una mesa `reservada` sí está permitido** — la respuesta a la duda 4 solo prohíbe borrar las `ocupada`.
- **Nuevo código 409 en el `errorHandler`** — "mesa no disponible" y "mesa ocupada" al borrar son conflictos de estado, no errores de validación.
- **Plano en rejilla de 4 columnas ordenada por número** — el diseño no sugiere posiciones libres; no se guardan coordenadas.
- **Estilos en el propio componente, sin tocar `web-shared`** — así el grupo `web-clientes` no pisa archivos compartidos y se mantiene paralelizable.
- **Seed de `rest-1` igual al diseño** — permite comparar la pantalla con la imagen a simple vista.
- **Sin cambios en la API de pedidos** — `orders.table_id` ya existe y acepta el id de la mesa; validarlo queda fuera de alcance.
- **Selección de mesa en un store aparte persistido en `sessionStorage`** — `CartStore.clear()` se ejecuta tras confirmar el pedido y no debe perder la mesa; así el cliente puede seguir pidiendo desde la misma mesa y no la pierde al recargar.
- **La carta redirige a la selección de mesa si no hay mesa para ese restaurante** — garantiza el orden restaurante → mesa → carta aunque se entre por URL directa.
- **Pedidos por mesa en web-empleados reutilizando `OrderStore`** — `GET /orders/active` ya trae `tableId`; se cruza en el cliente sin endpoint nuevo.

