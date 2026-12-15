# Recargar ingredientes y platos al cambiar de restaurante

## Metadatos

| Campo       | Valor                                         |
|-------------|-----------------------------------------------|
| Plan        | `20261215-000-recargar-listas-cambio-restaurante` |
| Rama git    | `000-recargar-listas-cambio-restaurante`      |
| Issue       | Sin issue                                     |
| Fecha       | 2026-12-15                                    |
| Tipo        | fix                                           |
| Estado      | En curso                                      |

## Tarea

Bug en `web-admin`. **Comportamiento actual**: estando en la lista de ingredientes (o platos) del restaurante 1, al pulsar en el menú lateral "Ingredientes" (o "Platos") del restaurante 2, la URL cambia pero la pantalla sigue mostrando los datos del restaurante 1. **Esperado**: se muestran los datos del restaurante 2.

**Pasos para reproducir**: iniciar sesión como admin → desplegar el restaurante 1 → entrar en Ingredientes → sin pasar por otra pantalla, pulsar Ingredientes del restaurante 2 → la lista no cambia. Lo mismo con Platos.

**Causa probable**: ambas rutas usan la misma configuración (`restaurants/:restaurantId/ingredients` y `.../dishes`). Al cambiar solo el parámetro `restaurantId`, Angular **reutiliza la instancia del componente**, por lo que `ngOnInit` no se vuelve a ejecutar. Además, el `restaurantId` se lee una única vez con `route.parent?.snapshot.params`, que no se actualiza. Resultado: `loadByRestaurant` no se llama con el nuevo id.

## Contexto

Los stores (`IngredientStore`, `DishStore`) son singletons `providedIn: 'root'` que guardan la lista en una signal. `IngredientStore` guarda `_currentRestaurantId` pero no lo usa; `DishStore` ni eso. Tampoco hay protección frente a respuestas HTTP que lleguen desordenadas (si se cambia rápido de restaurante, una respuesta lenta del anterior podría pisar la nueva).

Los formularios (`ingredient-form`, `dish-form`) también leen `restaurantId` con `snapshot` en `ngOnInit`; allí el cambio directo de restaurante no ocurre (hay que pasar por la lista), así que se dejan igual.

**Archivos implicados**

- [ingredient-list.component.ts](../packages/web-admin/src/app/features/ingredients/pages/ingredient-list/ingredient-list.component.ts) — lee el id con `snapshot` solo en `ngOnInit`
- [dish-list.component.ts](../packages/web-admin/src/app/features/dishes/pages/dish-list/dish-list.component.ts) — mismo problema
- [ingredient.store.ts](../packages/web-admin/src/app/features/ingredients/store/ingredient.store.ts) — carga sin vaciar ni proteger frente a respuestas obsoletas
- [dish.store.ts](../packages/web-admin/src/app/features/dishes/store/dish.store.ts) — idem
- [app.routes.ts](../packages/web-admin/src/app/app.routes.ts) — define `restaurants/:restaurantId/{dishes,ingredients}`
- [shell.component.html](../packages/web-admin/src/app/core/layout/shell.component.html) — enlaces del menú lateral que provocan el cambio

**Documentación y convenciones a respetar**

- [docs/arquitectura/arquitectura-frontend.md](../docs/arquitectura/arquitectura-frontend.md): patrón Store con signals; los componentes solo hablan con el store; RxJS solo para HTTP.
- Componentes standalone, `inject()`, sin punto y coma, comillas simples.
- Código en inglés, documentación `.md` en español.
- `web-admin` no tiene tests de frontend (`npm test` solo cubre la API): la verificación es manual.

## Alcance

**Incluido**

- Que las listas de ingredientes, platos y empleados y el dashboard del restaurante en `web-admin` reaccionen a cambios de `restaurantId`.
- Vaciar la lista anterior al empezar a cargar y descartar respuestas obsoletas en los stores.
- Verificación manual en el navegador.

**Fuera de alcance**

- Formularios de ingredientes, platos y empleados (no se puede cambiar de restaurante estando en ellos).
- `web-empleados` y `web-clientes`: revisado, no usan `snapshot` de ruta, no se tocan.
- Infraestructura de tests de frontend (decisión del usuario).
- Cambios en la API.

## Tareas

### Fase 1 — Corrección en los componentes

- [x] **T1** — En `IngredientListComponent`, sustituir la lectura por `snapshot` por una suscripción reactiva a `route.parent.paramMap` (`takeUntilDestroyed` o `toSignal` + `effect`) que actualice `restaurantId` y llame a `loadByRestaurant` en cada cambio (`ingredient-list.component.ts`)
- [x] **T2** — Aplicar el mismo cambio en `DishListComponent` (`dish-list.component.ts`)
- [x] **T3** — Aplicar el mismo cambio en `EmployeeListComponent`, tras revisar su store (`employee-list.component.ts`)
- [x] **T4** — Aplicar el mismo cambio en `RestaurantDashboardComponent` (`restaurant-dashboard.component.ts`)

### Fase 2 — Robustez de los stores

- [x] **T5** — En `IngredientStore.loadByRestaurant`, vaciar la lista al empezar y descartar la respuesta si `_currentRestaurantId` ya no coincide (`ingredient.store.ts`)
- [x] **T6** — Hacer lo mismo en `DishStore`, añadiendo `_currentRestaurantId` (`dish.store.ts`)
- [x] **T7** — Hacer lo mismo en el store de empleados si procede (`features/employees/store/`)

### Fase final — Verificación

- [ ] **T8** — Verificación manual (`npm run dev:api` + `npm run dev:admin`): cambiar entre restaurantes 1 y 2 en Ingredientes, Platos, Empleados y Dashboard, y volver al 1
  - _Pendiente: requiere navegador; el agente no puede hacerla. La debe hacer el usuario._
- [x] **T9** — Compilar los tres frontends con `npm run build -w @resttek/web-admin` (y comprobar que `web-empleados` y `web-clientes` no se ven afectados) y ejecutar `npm test` en la raíz
- [x] **T10** — Añadir a `docs/arquitectura/arquitectura-frontend.md` una nota: las páginas con parámetros de ruta deben reaccionar a cambios de parámetro, no usar solo `snapshot`

## Criterios de aceptación

- [ ] **CA1** — En Ingredientes del restaurante 1, al pulsar Ingredientes del restaurante 2 se muestran los del restaurante 2 sin recargar la página
- [ ] **CA2** — Lo mismo con Platos y con Empleados
- [ ] **CA3** — Al volver al restaurante 1 se muestran de nuevo sus datos
- [ ] **CA4** — Durante la carga no se ven datos del restaurante anterior
- [ ] **CA5** — El dashboard del restaurante muestra el restaurante seleccionado al cambiar de uno a otro
  - _CA1–CA5 sin marcar: dependen de la verificación manual en navegador (T8). El código y los builds están listos._
- [x] **CA6** — `web-admin` compila y `npm test` pasa

## Dudas para el usuario

Ninguna. Resueltas:

1. **Infraestructura de tests de frontend** — Respuesta: no; solo verificación manual. Se eliminan las tareas de test de frontend.
2. **Revisar `employees` y `web-empleados`** — Respuesta: sí. `employees` y el dashboard de `web-admin` tienen el mismo patrón y se incluyen; `web-empleados` no lo tiene.

## Decisiones tomadas por el agente

- **Issue `000`** — no se ha indicado número de issue.
- **Tipo `fix`** — es un bug de comportamiento sin funcionalidad nueva.
- **Arreglar en el componente y en el store** — el componente es la causa raíz (no reacciona al parámetro); el store se endurece para evitar datos obsoletos y condiciones de carrera.
- **Reactividad con `paramMap` del padre** — el parámetro `restaurantId` vive en la ruta padre, por eso se observa `route.parent`.
- **No se cambia la estrategia de rutas** (p. ej. `onSameUrlNavigation` o reutilización de rutas) — afectaría a toda la app y el arreglo local es más simple.
- **Formularios sin tocar** — no se puede cambiar de restaurante estando en ellos.
- **Sin test que reproduzca el fallo** — contradice la regla de empezar por un test, pero el usuario descartó crear infraestructura de tests de frontend; se compensa con la verificación manual T8.
