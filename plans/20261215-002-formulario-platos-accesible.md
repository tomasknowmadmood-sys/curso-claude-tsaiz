# Hacer accesible por teclado el formulario de platos de web-admin

## Metadatos

| Campo       | Valor                                         |
|-------------|-----------------------------------------------|
| Plan        | `20261215-002-formulario-platos-accesible`    |
| Rama git    | `002-formulario-platos-accesible`             |
| Issue       | #002                                          |
| Fecha       | 2026-12-15                                    |
| Tipo        | feat                                          |
| Estado      | En curso                                      |

## Tarea

El formulario de alta y edición de platos de `web-admin` (`/restaurants/:restaurantId/dishes/new` y `/restaurants/:restaurantId/dishes/:id/edit`) debe cumplir las pautas WCAG 2.2 nivel AA. El requisito principal de esta issue es que se pueda **completar y enviar solo con el teclado**, con un **orden de tabulación lógico** y un **foco siempre visible**. Hoy no es posible: los botones de "Guardar", "Cancelar", añadir y quitar ingredientes son `div` con `(click)`. No reciben el foco ni responden a Enter o Espacio. Además, el formulario mostrará los errores de validación junto a cada campo de forma accesible, y un vídeo grabado con Playwright demostrará todo el recorrido con teclado.

## Contexto

[dish-form.component.html](../packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html) está construido con elementos no semánticos. Estos son los problemas detectados y el criterio WCAG que incumplen:

| Problema | Criterio WCAG |
|----------|---------------|
| No hay `<form>`: Enter no envía y no hay `(ngSubmit)` | 2.1.1 Teclado |
| "Guardar", "Cancelar", "+" (añadir ingrediente) y el icono de papelera (quitar ingrediente) son `div` sin `tabindex`, sin rol y sin manejador de teclado: no se puede llegar a ellos | 2.1.1 Teclado, 4.1.2 Nombre, función, valor |
| El "+", la papelera y el enlace de volver (chevron) solo tienen un icono y ningún nombre accesible | 4.1.2, 2.4.4 Propósito de los enlaces |
| Los textos de los campos son `div.fake-label` sin asociar a su control. El selector de ingrediente y la cantidad no tienen etiqueta: solo un placeholder o una opción vacía | 1.3.1 Info y relaciones, 3.3.2 Etiquetas o instrucciones, 2.5.3 Etiqueta en el nombre |
| El título (`div.fake-title`) y el subtítulo de ingredientes (`div.fake-subtitle`) no son encabezados | 1.3.1, 2.4.6 Encabezados y etiquetas |
| En [styles.css](../packages/web-admin/src/styles.css) hay `button { outline: none; }` y `.btn` no define estilo de foco: al convertir los `div` en `button`, el foco no se vería | 2.4.7 Foco visible |
| Al quitar un ingrediente se elimina el elemento que tenía el foco, y el foco vuelve a `<body>` | 2.4.3 Orden del foco |
| No hay validación en el cliente: con el formulario vacío solo llega el primer error de la API (`El nombre del plato es obligatorio`, en [dish.service.ts](../packages/api/src/services/dish.service.ts)), que se muestra en un aviso genérico sin indicar qué campo falla | 3.3.1 Identificación de errores, 3.3.3 Sugerencias ante errores |
| El mensaje de error (`.alert-error`) aparece sin anunciarse | 4.1.3 Mensajes de estado |

El orden visual (nombre → precio → categoría → disponible → descripción → ingredientes → cancelar → guardar) ya coincide con el del DOM. Basta con no usar `tabindex` positivos y con que todos los controles sean nativos y enfocables.

La API valida que el nombre no esté vacío y que el precio sea mayor que 0 (`dish.service.ts`, líneas 100-105). La validación del cliente usará las mismas reglas.

**Archivos implicados**

- [packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html](../packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.html): plantilla que se reescribe con elementos semánticos.
- [packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.ts](../packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.ts): validación y gestión del foco.
- [packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.css](../packages/web-admin/src/app/features/dishes/pages/dish-form/dish-form.component.css): sustituir las clases `fake-*`, y añadir estilos de foco y de error por campo.
- [packages/web-admin/src/styles.css](../packages/web-admin/src/styles.css): `button { outline: none; }` y falta de `:focus-visible` en `.btn`.
- [packages/web-admin/src/app/features/ingredients/pages/ingredient-form/ingredient-form.component.html](../packages/web-admin/src/app/features/ingredients/pages/ingredient-form/ingredient-form.component.html): referencia del patrón correcto (`<form (ngSubmit)>`, `<label for>`, `<button type="submit">`).
- [packages/api/src/services/dish.service.ts](../packages/api/src/services/dish.service.ts): reglas de validación del plato en el servidor (solo lectura).
- [package.json](../package.json) y [.gitignore](../.gitignore) de la raíz: nuevo script `e2e` y exclusión de los artefactos de Playwright.
- `e2e/` (nuevo): configuración y test de Playwright que graba el vídeo.

**Documentación y convenciones a respetar**

- [docs/arquitectura/arquitectura-frontend.md](../docs/arquitectura/arquitectura-frontend.md): patrón Store; el componente no cambia su relación con `DishStore` ni `DishService`.
- Código en inglés y documentación `.md` en español. Los textos visibles de la interfaz siguen en español, como en el resto de la app.
- `web-admin` no tiene tests unitarios de frontend (`npm test` solo cubre la API). El test e2e de Playwright de este plan es la prueba automática del formulario. Va en un script aparte (`npm run e2e`) y no forma parte de `npm test`.
- Credenciales tras el seed: `admin@resttek.com` / `admin@resttek.com` (ver `README.md`).

## Alcance

**Incluido**

- Usar `<form (ngSubmit)>` con `<button type="submit">` y `<button type="button">` para el resto de acciones.
- Asociar cada campo a su `<label for>`, incluidos el selector de ingrediente y la cantidad. Si una etiqueta no debe verse, se oculta solo visualmente.
- Dar nombre accesible (`aria-label`) a los controles que solo tienen icono, y marcar los iconos decorativos con `aria-hidden`.
- Convertir el título y el subtítulo en encabezados (`h1`, `h2`).
- Validar en el cliente el nombre (obligatorio) y el precio (mayor que 0). Mostrar un mensaje bajo cada campo con error, vinculado con `aria-invalid` y `aria-describedby`, y llevar el foco al primer campo con error.
- Hacer visible el foco (`:focus-visible`) en botones, enlaces y chips del formulario, con contraste suficiente (WCAG 2.4.7 y 1.4.11).
- Hacer que Enter en el selector o la cantidad de ingrediente añada el ingrediente en vez de enviar el formulario.
- Gestionar el foco tras añadir o quitar un ingrediente.
- Anunciar el error de la API con `role="alert"` y desactivar el botón con `[disabled]` mientras se guarda.
- Test e2e con Playwright (Chromium), solo con teclado, que graba en vídeo el recorrido completo y lo guarda en `plans/criterio-aceptacion.webm`.
- Documentar el patrón en la guía de frontend.

**Fuera de alcance**

- Cambiar los colores de la paleta global (p. ej. el contraste de `--text-muted` o del placeholder): decidido por el usuario (duda 1).
- Convertir el vídeo a `.mp4` (requiere `ffmpeg`): decidido por el usuario (duda 4).
- Otros formularios y pantallas de `web-admin` (listado de platos, shell, etc.), aunque se beneficien del estilo de foco global.
- `web-empleados`, `web-clientes`, `web-shared` y la API.
- Tests unitarios de componentes Angular, auditorías automáticas (axe, Lighthouse CI) y ejecutar el e2e en CI.

## Tareas

### Fase 1 — Infraestructura e2e y test de aceptación en rojo

- [x] **T1** — Instalar `@playwright/test` como devDependency de la raíz y el navegador Chromium (`npx playwright install chromium`). Añadir `"e2e": "playwright test"` a los scripts y `test-results/`, `playwright-report/` y `e2e/.auth/` a `.gitignore` (package.json, .gitignore)
- [x] **T2** — Crear `playwright.config.ts` en la raíz: `testDir: 'e2e'`, `baseURL: 'http://localhost:4200'`, solo Chromium, `video: 'on'` a 1280x800, `launchOptions.slowMo` para que el vídeo se pueda seguir, y `webServer` que arranque `npm run dev:api` (puerto 3000) y `npm run dev:admin` (puerto 4200) reutilizando servidores ya en marcha (playwright.config.ts)
- [x] **T3** — Crear el helper de login por teclado: ir a `/login`, escribir el email y la contraseña de `admin@resttek.com` con `page.keyboard` y enviar con Enter (e2e/helpers/login.ts)
- [x] **T4** — Escribir el test `dish-form-keyboard.spec.ts`, que solo usa `page.keyboard` (Tab, Mayús+Tab, Enter, Espacio, flechas y escritura) dentro del formulario. Pasos: 1) abrir `/restaurants/rest-2/dishes/new` y recorrer todos los campos con Tab, comprobando en cada paso el elemento enfocado (`toBeFocused`); 2) enviar el formulario vacío y comprobar los mensajes de error, `aria-invalid="true"` y el foco en "Nombre"; 3) añadir dos ingredientes y quitar uno, comprobando el foco; 4) rellenar todos los campos y guardar; 5) comprobar que el plato aparece en el listado. Usar un nombre único con marca de tiempo (e2e/dish-form-keyboard.spec.ts)
- [x] **T5** — En el `afterEach` del test, cerrar el contexto y copiar el vídeo con `page.video().saveAs('plans/criterio-aceptacion.webm')` (e2e/dish-form-keyboard.spec.ts)
- [x] **T6** — Ejecutar `npm run seed` y `npm run e2e` y comprobar que el test **falla** (rojo) porque "Guardar" no es alcanzable con Tab. Anotar en el plan dónde falla.
  - Resultado (rojo): el test falla en la primera comprobación semántica, `getByRole('heading', { level: 1, name: 'Nuevo plato' })` → *element(s) not found*, porque el título es un `div.fake-title`. Es el primer síntoma del mismo problema: el formulario no usa elementos nativos. Tras él fallarían el enlace de volver sin nombre accesible, los campos sin `label` y "Guardar", que es un `div` y no se puede alcanzar con Tab.

### Fase 2 — Estructura semántica del formulario

- [x] **T7** — Envolver el contenido de la tarjeta en `<form (ngSubmit)="onSubmit()" class="card form-card" novalidate>` y sustituir el `div` "Guardar" por `<button type="submit" class="btn btn-primary" [disabled]="loading()">` (dish-form.component.html)
- [x] **T8** — Sustituir el `div` "Cancelar" por `<a [routerLink]="listUrl" class="btn btn-secondary">` (dish-form.component.html)
- [x] **T9** — Sustituir los `div.fake-label` por `<label for="...">` y añadir `id` a cada control (`name`, `price`, `category`, `available`, `description`). Usar `<h1>` para el título y `<h2>` para "Ingredientes del plato", y retocar el CSS para que no cambie el aspecto (dish-form.component.html, dish-form.component.css)
- [x] **T10** — Añadir al enlace de volver `aria-label="Volver al listado de platos"` y `aria-hidden="true"` a todos los `lucide-icon` decorativos del formulario (dish-form.component.html)
- [x] **T11** — Añadir `role="alert"` al contenedor del error de la API (dish-form.component.html)

### Fase 3 — Validación por campo accesible

- [x] **T12** — Añadir al componente un signal `fieldErrors` (`{ name?: string; price?: string }`) y un método privado `validate()` con las mismas reglas que la API: nombre obligatorio (sin contar espacios) y precio mayor que 0. Los mensajes serán "El nombre del plato es obligatorio" y "El precio debe ser mayor que 0" (dish-form.component.ts)
- [x] **T13** — En `onSubmit()`, llamar a `validate()` antes de la llamada a la API. Si hay errores, no enviar y mover el foco al primer campo con error, usando `viewChild` sobre los inputs (dish-form.component.ts)
- [x] **T14** — Mostrar bajo "Nombre" y "Precio" un `<p id="name-error" class="field-error">` (o `price-error`) cuando haya error. En el input, enlazar `[attr.aria-invalid]` y `[attr.aria-describedby]` y añadir `required` y `aria-required="true"`. Marcar los campos obligatorios en su etiqueta (dish-form.component.html)
- [x] **T15** — Limpiar el error de un campo cuando el usuario lo corrige (`(ngModelChange)`) y dar estilo a `.field-error` y al borde del input inválido, con el color de error de la paleta y un icono o texto, no solo color (WCAG 1.4.1) (dish-form.component.ts, dish-form.component.css)

### Fase 4 — Ingredientes accesibles por teclado

- [x] **T16** — Añadir `<label for="newIngredientId">` y `<label for="newIngredientQty">` visualmente ocultas con una clase utilitaria `.visually-hidden` (styles.css, dish-form.component.html)
- [x] **T17** — Sustituir el `div` "+" por `<button type="button" class="btn btn-secondary btn-sm" aria-label="Añadir ingrediente" (click)="addIngredient()">` (dish-form.component.html)
- [x] **T18** — Sustituir el `div.chip-remove` por `<button type="button" class="chip-remove" [attr.aria-label]="'Quitar ' + getIngredientName(ing.ingredientId)">` y marcar la lista de chips con `role="list"` / `role="listitem"` (dish-form.component.html)
- [x] **T19** — Capturar `(keydown.enter)` en el selector y en la cantidad de ingrediente: llamar a `addIngredient()` y hacer `preventDefault()` para que no se envíe el formulario (dish-form.component.html, dish-form.component.ts)
- [x] **T20** — Gestionar el foco: tras añadir, devolverlo al selector de ingrediente. Tras quitar, llevarlo al botón de quitar del chip siguiente o, si no lo hay, al selector. Usar `viewChild`/`viewChildren` y `afterNextRender` o `setTimeout` (dish-form.component.ts)

### Fase 5 — Foco visible

- [x] **T21** — Eliminar `outline: none` de la regla global `button` y añadir un estilo `:focus-visible` común para `.btn`, `a` y `button` (contorno de 2px con `var(--border-focus)` y `outline-offset: 2px`), con contraste ≥ 3:1 sobre `--bg-card` (styles.css)
- [x] **T22** — Añadir `:focus-visible` a `.back-link` y `.chip-remove`, de modo que el contorno no quede recortado ni tapado por otros elementos (WCAG 2.4.11) (dish-form.component.css)
- [x] **T23** — Comprobar con una herramienta de contraste que el indicador de foco (`#4ade80` sobre `#1a1e2b` y sobre `#22c55e` en el botón primario) alcanza 3:1. Si no, ajustar el `outline-offset` o el color del contorno del botón primario (styles.css)
  - Resultado (fórmula de luminancia relativa de WCAG 2.x): `#4ade80` sobre `--bg-card` `#1a1e2b` **9.53:1**, sobre `--bg-primary` **11.07:1** y sobre el chip (`--bg-hover` `#222839`) **8.42:1**. Sobre el verde del botón primario (`#22c55e`) solo da 1.31:1, pero con `outline-offset: 2px` el contorno no toca el botón: queda separado por una franja de `--bg-card`, que es su color adyacente (9.53:1). No hace falta ajustar nada.
  - Observación fuera de alcance: el rojo de error `#ef4444` sobre `--bg-card` da 4.41:1, un poco por debajo del 4.5:1 que pide el texto pequeño (WCAG 1.4.3). Afecta a los mensajes por campo y a `.alert-error`. Se deja como está porque la paleta queda fuera de alcance (duda 1).

### Fase 6 — Test de aceptación en verde y verificación manual

- [x] **T24** — Ejecutar `npm run e2e` y comprobar que el test pasa (verde) y que se genera `plans/criterio-aceptacion.webm`. Revisar el vídeo: se ve el foco en cada paso, los errores por campo, los ingredientes y el plato creado en el listado.
- [x] **T25** — Verificación manual con VoiceOver (Cmd+F5): cada campo se anuncia con su etiqueta y "obligatorio", los errores por campo y el de la API se leen, y los botones de solo icono tienen nombre.
  - Sustituida por una verificación automática, acordada con el usuario al empezar (el agente no puede usar VoiceOver): `e2e/dish-form-a11y.spec.ts` comprueba en el árbol de accesibilidad de Chromium los roles y nombres de todos los campos, `aria-required`, los errores por campo como descripción accesible de cada input, los nombres "Volver al listado de platos", "Añadir ingrediente" y "Quitar <ingrediente>", y el error de la API como `role="alert"` (con la respuesta de la API simulada). **Pendiente**: escucharlo con VoiceOver.
- [x] **T26** — Verificación manual en modo edición (`/restaurants/rest-2/dishes/<id>/edit`): modificar el precio, quitar un ingrediente, añadir otro y guardar solo con el teclado. Comprobar en Chrome y Safari que el foco es visible y que con el ratón no aparece el contorno en los botones.
  - Automatizada en Chromium con `e2e/dish-form-a11y.spec.ts`: crea un plato por API, lo edita solo con teclado (precio, quitar Harina con Espacio, añadir Tomate con Enter y guardar con Enter) y comprueba en la API el precio y los ingredientes guardados. Además, al hacer clic con el ratón en un botón no aparece el contorno (`outline-style: none`). **Pendiente**: revisarlo en Safari, porque WebKit no está instalado en Playwright.

### Fase 7 — Documentación

- [x] **T27** — Añadir a `docs/arquitectura/arquitectura-frontend.md` una sección breve "Accesibilidad de formularios": `<form>` con `ngSubmit`, `label for`, `button` nativos, `aria-label` en botones de solo icono, errores por campo con `aria-invalid` y `aria-describedby`, `.visually-hidden` y `:focus-visible`
- [x] **T28** — Documentar en `README.md` el comando `npm run e2e` (requiere haber hecho el seed y `npx playwright install chromium`) (README.md)

### Fase final — Verificación

- [x] **T29** — Ejecutar `npm run build -w @resttek/web-admin` y comprobar que compila sin errores ni avisos nuevos
- [x] **T30** — Ejecutar `npm test` y `npm run e2e` en la raíz y comprobar que toda la batería pasa

## Criterios de aceptación

- [x] **CA1** - Grabar un video con playwright en el que se ve como se utiliza el formulario, solo usando el teclado. Se tiene que mostrar, como navega por los campos, como envia el formulario sin rellenar los campos para que se muestren los errores, luego añade un par de ingredientes y elimina uno, y finalmente rellena todos los campos, crea el plato y vemos el plato creado. El video se guardara en plans/criterio-aceptacion.webm
  - Validado: `e2e/dish-form-keyboard.spec.ts` graba `plans/criterio-aceptacion.webm` (~25 s). Revisado fotograma a fotograma: recorrido con Tab, errores al enviar vacío, dos ingredientes añadidos y uno quitado, y el plato creado en el listado.
- [x] **CA2** — Solo con el teclado se puede crear un plato nuevo (nombre, precio, categoría, disponibilidad, descripción y al menos un ingrediente) y guardarlo; el plato aparece en el listado.
  - Validado con `e2e/dish-form-keyboard.spec.ts` (pasos 4 y 5).
- [x] **CA3** — Solo con el teclado se puede editar un plato existente, incluido quitar un ingrediente, y guardar los cambios.
  - Validado con `e2e/dish-form-a11y.spec.ts` ("edit mode with the keyboard"): cambia el precio, quita un ingrediente con Espacio, añade otro con Enter, guarda con Enter y lo comprueba en la API.
- [x] **CA4** — Con Tab, el orden del foco es: volver → nombre → precio → categoría → disponible → descripción → quitar de cada chip → selector de ingrediente → cantidad → añadir → cancelar → guardar. Mayús+Tab lo recorre a la inversa y no hay trampas de foco.
  - Validado con `e2e/dish-form-keyboard.spec.ts`: recorrido completo con Tab y a la inversa con Mayús+Tab, sin trampas de foco. Los botones de quitar de los chips quedan entre la descripción y el selector (pasos 3 y 4).
- [x] **CA5** — Todo elemento enfocable del formulario muestra un indicador de foco visible, con contraste ≥ 3:1 respecto al fondo, que no queda tapado por otro contenido.
  - Validado: el e2e comprueba un contorno de 2px en volver, añadir, quitar, cancelar y guardar. Contraste de 9.53:1 sobre `--bg-card` y 8.42:1 sobre el chip (ver T23). En el vídeo se ve el anillo completo, sin recortes.
- [x] **CA6** — Enter en un campo de texto o número de los datos del plato envía el formulario. Enter en el selector o en la cantidad de ingrediente añade el ingrediente sin enviar el formulario.
  - Validado con `e2e/dish-form-keyboard.spec.ts`: Enter en "Nombre" envía. Enter en la cantidad y en el selector añade el ingrediente sin hacer ningún POST.
- [x] **CA7** — Tras añadir o quitar un ingrediente, el foco queda en un elemento lógico (selector o chip siguiente), nunca en `<body>`.
  - Validado: tras añadir, el foco queda en el selector; tras quitar, en el botón de quitar del chip siguiente (e2e de creación y de edición).
- [ ] **CA8** — Un lector de pantalla (VoiceOver) anuncia cada campo con su etiqueta, los botones de solo icono con su nombre ("Añadir ingrediente", "Quitar <ingrediente>", "Volver al listado de platos"), los errores por campo y el mensaje de error de la API al aparecer.
  - Sin marcar: pendiente de verificación manual con VoiceOver. Comprobado de forma automática en el árbol de accesibilidad de Chromium (`e2e/dish-form-a11y.spec.ts`): etiquetas, "obligatorio" (`aria-required`), los nombres de los botones de solo icono, los errores por campo como descripción accesible y el error de la API con `role="alert"`.
- [x] **CA9** — El aspecto visual del formulario con ratón no cambia de forma apreciable respecto al actual, salvo el indicador de foco y los mensajes de error.
  - Validado comparando capturas de `development` y de la rama con un ingrediente añadido. Solo cambian el asterisco de obligatorio, el foco tras añadir y la altura del chip (unos 4px menos).
- [x] **CA10** — `npm run build -w @resttek/web-admin` compila sin errores y todos los tests (`npm test` y `npm run e2e`) pasan.
  - Validado: el build compila sin errores ni avisos, y pasan `npm test` (66) y `npm run e2e` (5).
- [x] **CA11** — Al enviar el formulario con el nombre vacío y el precio a 0, no se hace ninguna petición a la API. Bajo cada uno de esos campos aparece su mensaje de error, los inputs tienen `aria-invalid="true"` y `aria-describedby` apuntando al mensaje, y el foco va al campo "Nombre". Al corregir un campo, su error desaparece.
  - Validado con `e2e/dish-form-keyboard.spec.ts` (paso 2): ningún POST, errores bajo nombre y precio, `aria-invalid="true"`, `aria-describedby` apuntando a `name-error` y `price-error`, foco en "Nombre", y los errores desaparecen al corregir los campos (paso 4).

## Dudas para el usuario

1. **¿El alcance es solo la operabilidad por teclado (lo que pide la issue) o la auditoría WCAG 2.2 AA completa del formulario?** La auditoría completa incluiría, por ejemplo, el contraste de `--text-muted` (`#5c6378` sobre fondo oscuro, que no llega a 4.5:1) y el del placeholder, que afectarían a toda la app.
   - Suposición actual: teclado y foco, más las correcciones semánticas necesarias para ello (etiquetas, nombres accesibles, `role="alert"`). La paleta de colores queda fuera.
   - Respuesta: solo teclado y foco, con la semántica mínima necesaria. La paleta de colores queda fuera.
2. **¿Se añade validación en el cliente con mensajes por campo (nombre obligatorio, precio > 0), vinculados con `aria-invalid` y `aria-describedby`?**
   - Suposición actual: no. Hoy solo se muestra el error de la API y se mantiene así.
   - Respuesta: primero "no", pero al añadir el CA1 (que el vídeo muestre los errores al enviar el formulario vacío) el usuario cambió a **sí: validación por campo**. Se añaden la fase 3 y el CA11.
3. **El estilo global de foco (`:focus-visible` en `styles.css`) afectará a todos los botones y enlaces de `web-admin`, no solo al formulario de platos. ¿Te parece bien?**
   - Suposición actual: sí. Es una mejora general y la alternativa sería duplicar estilos en cada componente.
   - Respuesta: sí, estilo de foco global en `styles.css`.
4. **El CA1 pedía el vídeo en `.mp4`, pero Playwright graba en `.webm` y no hay `ffmpeg` instalado para convertirlo. ¿Cómo se hace?**
   - Suposición actual: Playwright y conversión con `ffmpeg`.
   - Respuesta: Playwright y vídeo **`.webm`**, sin `ffmpeg`. El CA1 se actualiza a `plans/criterio-aceptacion.webm`.

## Decisiones tomadas por el agente

- **Número de issue `002`**: indicado por el usuario.
- **Rama `002-formulario-platos-accesible`**: describe el resultado y sigue la convención de los planes anteriores.
- **Elementos nativos en vez de `tabindex` y `role` sobre `div`**: `<button>`, `<a>`, `<label>` y `<form>` ya ofrecen foco, activación con Enter y Espacio, y semántica sin código extra. Así lo hacen también los formularios de ingredientes, restaurantes y empleados.
- **"Cancelar" como enlace (`<a routerLink>`)**: es navegación, no una acción sobre el formulario.
- **`:focus-visible` en vez de `:focus`**: muestra el foco al usar el teclado sin añadir contornos al hacer clic con el ratón.
- **Gestión explícita del foco al quitar chips**: si no se hace, el foco se pierde al destruirse el botón (WCAG 2.4.3).
- **Validación con las mismas reglas que la API y sin `ReactiveForms`**: se mantiene `FormsModule` y `ngModel`, como en el resto de formularios, con un signal de errores. Así el cambio es pequeño y coherente con la app. La API sigue validando y su error se muestra en el aviso con `role="alert"`.
- **Playwright en la raíz (`e2e/`) y no dentro de `web-admin`**: el test necesita levantar la API y el frontend, que es responsabilidad del monorepo. Va en un script `npm run e2e` separado de `npm test` para no hacer más lento ni más frágil el ciclo de tests de la API.
- **Test e2e escrito primero (T4-T6) como "test rojo"**: así se respeta el TDD que exige `implement-plan`. El mismo test que valida el CA1 a CA7 graba el vídeo del CA1.
- **`slowMo` y viewport fijos en el vídeo**: para que el recorrido se pueda seguir a ojo. No afectan al resultado del test.
- **Plato con nombre único (marca de tiempo)**: el seed es idempotente y no borra platos, así que el test puede ejecutarse varias veces sin chocar con datos anteriores.
- **El login del test también se hace con teclado**: el CA1 pide usar solo el teclado. El login queda fuera del formulario, pero así el vídeo no tiene interacciones de ratón.
- **No tocar la lógica de negocio ni el Store**: el cambio se limita a la plantilla, los estilos, la validación y la gestión del foco en el componente.
