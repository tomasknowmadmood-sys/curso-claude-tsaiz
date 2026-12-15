# Corregir página en blanco al entrar directamente en rutas anidadas de web-admin

## Metadatos

| Campo       | Valor                                         |
|-------------|-----------------------------------------------|
| Plan        | `20261215-001-corregir-carga-rutas-profundas` |
| Rama git    | `001-corregir-carga-rutas-profundas`          |
| Issue       | #001                                          |
| Fecha       | 2026-12-15                                    |
| Tipo        | fix                                           |
| Estado      | En curso                                      |

## Tarea

Bug en `web-admin`. **Comportamiento actual**: al abrir directamente (escribiendo la URL, recargando con F5 o desde un enlace externo) una ruta con más de un segmento, como `http://localhost:4200/restaurants/rest-2/dishes`, la página se queda en blanco. **Esperado**: la app carga y muestra la pantalla de esa ruta (o el login si no hay sesión, y tras él la ruta pedida o el dashboard).

**Pasos para reproducir**: `npm run dev:api` + `npm run dev:admin` → iniciar sesión → navegar a Platos de un restaurante → pulsar F5 (o pegar la URL en una pestaña nueva) → página en blanco y, en la consola del navegador, errores de carga de módulos (`main.js` / `styles.css` servidos como `text/html`).

**Causa**: [packages/web-admin/src/index.html](../packages/web-admin/src/index.html) **no tiene `<base href="/">`**, a diferencia de `web-empleados` y `web-clientes`. Sin esa etiqueta, el navegador resuelve las rutas relativas de los recursos (`main.js`, `styles.css`, `favicon.ico`, chunks lazy) respecto a la URL actual. Por ejemplo, pide `/restaurants/rest-2/main.js`. El servidor de desarrollo responde con el `index.html` como fallback de SPA, el script no se ejecuta y Angular nunca arranca. Además, el router de Angular necesita la base href para funcionar. Las rutas de un solo segmento (`/dashboard`) funcionan por casualidad porque su "directorio" es `/`.

## Contexto

La configuración de rutas ([app.routes.ts](../packages/web-admin/src/app/app.routes.ts)) es correcta. El problema está solo en el documento HTML de arranque. `angular.json` no define `baseHref`, así que el build tampoco la inyecta. La comparación con las otras dos apps confirma que la omisión es un descuido del commit inicial.

**Archivos implicados**

- [packages/web-admin/src/index.html](../packages/web-admin/src/index.html): falta `<base href="/">`
- [packages/web-empleados/src/index.html](../packages/web-empleados/src/index.html) y [packages/web-clientes/src/index.html](../packages/web-clientes/src/index.html): referencia correcta (línea 6)
- [packages/web-admin/src/app/app.routes.ts](../packages/web-admin/src/app/app.routes.ts): rutas anidadas `restaurants/:restaurantId/...` afectadas

**Documentación y convenciones a respetar**

- [docs/arquitectura/arquitectura-frontend.md](../docs/arquitectura/arquitectura-frontend.md): diferencias entre apps.
- Código en inglés, documentación `.md` en español.
- `web-admin` no tiene tests de frontend (`npm test` solo cubre la API), así que la verificación es manual y con el build.

## Alcance

**Incluido**

- Añadir `<base href="/">` al `index.html` de `web-admin`, en la misma posición que en las otras apps.
- Verificar en el navegador la carga directa y la recarga en rutas anidadas (platos, ingredientes, empleados, dashboard del restaurante, formularios de edición).
- Comprobar que el build de producción incluye la etiqueta.
- Nota breve en la documentación de frontend.

**Fuera de alcance**

- Volver a la ruta pedida tras el login si no hay sesión (el comportamiento actual del `authGuard` se mantiene).
- Infraestructura de tests de frontend.
- Cambios en `web-empleados`, `web-clientes` o la API.

## Tareas

### Fase 1 — Reproducir

- [x] **T1** — Reproducir el fallo: con API y `web-admin` en marcha, abrir directamente `http://localhost:4200/restaurants/rest-2/dishes` y anotar los errores de consola y de la pestaña Red (petición a `/restaurants/rest-2/main.js` que devuelve HTML)

### Fase 2 — Corrección

- [x] **T2** — Añadir `<base href="/">` tras la etiqueta `<title>` en `packages/web-admin/src/index.html`, igual que en `web-empleados` y `web-clientes`

### Fase 3 — Verificación

- [ ] **T3** — Verificación manual con sesión iniciada: cargar directamente y recargar con F5 `/restaurants/rest-2/dishes`, `/restaurants/rest-2/ingredients`, `/restaurants/rest-2/employees`, `/restaurants/rest-2/dashboard`, `/restaurants/rest-2/dishes/new` y un `/restaurants/rest-2/dishes/<id>/edit`. Comprobar que no hay errores de consola y que los iconos y el favicon cargan
  - _Pendiente de verificación manual en navegador: con `curl` se ha comprobado que todas las rutas anidadas sirven el HTML con `<base href="/">` y que `/main.js`, `/styles.css` y `/favicon.ico` responden 200 con su tipo correcto._
- [ ] **T4** — Verificación manual sin sesión: abrir directamente `/restaurants/rest-2/dishes` en una ventana privada y comprobar que redirige al login sin pantalla en blanco. Abrir también una ruta inexistente anidada (`/foo/bar/baz`) y comprobar que se muestra el componente "not found"
  - _Pendiente de verificación manual en navegador: con `curl` se ha comprobado que todas las rutas anidadas sirven el HTML con `<base href="/">` y que `/main.js`, `/styles.css` y `/favicon.ico` responden 200 con su tipo correcto._
- [x] **T5** — Ejecutar `npm run build -w @resttek/web-admin` y comprobar que `packages/web-admin/dist/web-admin/browser/index.html` contiene `<base href="/">`

### Fase 4 — Documentación

- [x] **T6** — Añadir en `docs/arquitectura/arquitectura-frontend.md` una nota: todas las apps deben declarar `<base href="/">` en su `index.html` para que funcionen las URLs profundas

### Fase final — Verificación

- [x] **T7** — Ejecutar `npm test` en la raíz y comprobar que toda la batería pasa

## Criterios de aceptación

- [ ] **CA1**: Abrir directamente o recargar `http://localhost:4200/restaurants/rest-2/dishes` con sesión iniciada muestra la lista de platos del restaurante 2
  - _Pendiente de verificación manual en navegador: con `curl` se ha comprobado que todas las rutas anidadas sirven el HTML con `<base href="/">` y que `/main.js`, `/styles.css` y `/favicon.ico` responden 200 con su tipo correcto._
- [ ] **CA2**: Lo mismo ocurre con ingredientes, empleados, dashboard del restaurante y los formularios de alta y edición anidados
  - _Pendiente de verificación manual en navegador: con `curl` se ha comprobado que todas las rutas anidadas sirven el HTML con `<base href="/">` y que `/main.js`, `/styles.css` y `/favicon.ico` responden 200 con su tipo correcto._
- [ ] **CA3**: En esas cargas directas, ninguna petición a `main.js`, `styles.css` o los chunks va a una ruta anidada (`/restaurants/...`), y la consola no muestra errores de carga de módulos
  - _Pendiente de verificación manual en navegador: con `curl` se ha comprobado que todas las rutas anidadas sirven el HTML con `<base href="/">` y que `/main.js`, `/styles.css` y `/favicon.ico` responden 200 con su tipo correcto._
- [ ] **CA4**: Sin sesión, la carga directa de una ruta anidada redirige al login en lugar de quedarse en blanco
  - _Pendiente de verificación manual en navegador: con `curl` se ha comprobado que todas las rutas anidadas sirven el HTML con `<base href="/">` y que `/main.js`, `/styles.css` y `/favicon.ico` responden 200 con su tipo correcto._
- [x] **CA5**: El `index.html` generado por el build de producción contiene `<base href="/">`
- [x] **CA6**: Todos los tests existentes (`npm test`) pasan

## Dudas para el usuario

Ninguna.

## Decisiones tomadas por el agente

- **Número de issue `001`**: indicado por el usuario.
- **Corregir en `index.html` y no con `baseHref` en `angular.json`**: es como lo hacen las otras dos apps, así las tres quedan homogéneas. Un `baseHref` solo en el build no arreglaría `ng serve` de forma explícita.
- **Sin test automatizado**: `web-admin` no tiene infraestructura de tests de frontend (en el plan anterior el usuario decidió dejarla fuera). La reproducción y la verificación son manuales y se apoyan en el build (T5).
- **Redirección post-login a la ruta original fuera de alcance**: es una mejora distinta al bug de la pantalla en blanco.
