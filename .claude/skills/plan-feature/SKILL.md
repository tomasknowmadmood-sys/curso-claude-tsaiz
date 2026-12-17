---
name: plan-feature
description: Genera el plan de implementación de una issue de GitHub (nueva funcionalidad, bug, refactor o cualquier cambio en el código), lo guarda en plans/ a partir de la plantilla assets/template.md y lo sube como comentario de la issue. El usuario debe indicar la issue. Si el plan afecta a varias aplicaciones, agrupa las tareas por aplicación para poder implementarlas en paralelo con subagentes. Úsala cuando el usuario pida planificar, diseñar o desglosar en tareas una issue ("planifica la issue 12", "haz un plan para la #12", "/plan-feature 12").
argument-hint: <num_issue> [indicaciones adicionales]
allowed-tools: Read, Grep, Glob, Write, Edit, AskUserQuestion, Bash(date:*), Bash(ls:*), Bash(git log:*), Bash(git status:*), Bash(gh issue view:*), Bash(gh issue list:*), Bash(gh issue comment:*), Bash(gh api:*), Bash(gh repo view:*), mcp__slack__slack_post_message, mcp__slack__slack_list_channels
---

# Plan de implementación

Genera el plan de implementación de **una issue de GitHub**, lo guarda en `plans/` en la raíz del proyecto y lo **sube como comentario de la issue**. **Esta skill solo planifica: no modifica código, no crea ramas ni hace commits.**

## Contexto actual

- Fecha (yyyyMMdd): !`date +%Y%m%d`
- Repositorio: !`gh repo view --json nameWithOwner --jq .nameWithOwner 2>/dev/null || echo 'no se puede acceder al repositorio con gh'`
- Planes existentes: !`ls plans 2>/dev/null || echo 'todavía no existe la carpeta plans'`
- Últimos commits: !`git log --oneline -5 2>/dev/null || echo 'no es un repositorio git'`

Petición del usuario (puede estar vacía): $ARGUMENTS

## Pasos

### 1. Obtener la issue con GitHub CLI

La issue **la tiene que indicar el usuario**. No elijas ni propongas una issue por tu cuenta.

1. Extrae de los argumentos el **número de issue** (`#12`, `12`, `issue 12`...).
2. Si no hay número, pregúntalo con `AskUserQuestion` (el usuario lo indica con "Other"; puedes ofrecer como ayuda las issues abiertas que muestre `gh issue list --state open --limit 10`, pero que la elija él). No sigas sin número de issue: **no existe la opción "sin issue"**.
3. Lee la issue: `gh issue view <num> --json number,title,body,labels,state,comments`.
   - Si falla (no existe, no hay `gh`, no hay sesión: `gh auth status`...), explica el motivo al usuario y **detente**: sin issue no hay plan.
   - Si la issue está cerrada (`state: CLOSED`), avisa y pregunta con `AskUserQuestion` si quiere planificarla igualmente.
4. Del título, el cuerpo, las etiquetas y los comentarios saca **qué hay que hacer**:
   - Etiquetas de tipo: `bug` → `fix`; `feature`/`enhancement` → `feat`.
   - Etiquetas `proyecto:api`, `proyecto:web-admin`, `proyecto:web-empleados`, `proyecto:web-clientes` y `proyecto:web-shared` → primeras pistas de las aplicaciones afectadas (confírmalas al investigar el código).
5. Si lo que pide la issue no se entiende, o el usuario añadió indicaciones en los argumentos que la contradicen, pregunta con `AskUserQuestion` antes de seguir.
6. Comprueba si la issue ya tiene un plan subido: `gh api repos/{owner}/{repo}/issues/<num>/comments --paginate --jq '.[] | select(.body | startswith("<!-- resttek-plan:")) | {id, url: .html_url}'`. Si lo tiene, avisa al usuario y pregunta con `AskUserQuestion` si quiere **reemplazarlo** (se editará ese comentario en el paso 6) o cancelar.

### 2. Investigar el código

1. Lee el `CLAUDE.md` del proyecto y la documentación que referencie y sea relevante para la tarea (por ejemplo `docs/`).
2. Localiza con `Grep`/`Glob` y lee los archivos implicados: rutas, controladores, servicios, repositorios, modelos, middlewares, componentes, stores, tests existentes...
3. Si es un bug, identifica la causa probable y dónde se reproduce.
4. Anota las convenciones del proyecto que afecten a la implementación (estilo, capas, nombres, tests) para respetarlas en las tareas.
5. **Determina las aplicaciones afectadas** (`api`, `web-admin`, `web-empleados`, `web-clientes`, `web-shared`) y qué comparten entre ellas (contratos de la API, modelos o componentes de `web-shared`, scripts de la raíz).

### 3. Calcular el nombre del plan

- **Nombre del archivo**: `<yyyyMMdd>-<num_issue>-<breve_descripcion>.md`
- **Rama git**: el mismo nombre **sin la fecha**: `<num_issue>-<breve_descripcion>`

Reglas para `<breve_descripcion>`:

- kebab-case, en minúsculas, de 2 a 5 palabras.
- Sin tildes, `ñ` ni caracteres especiales (`paginacion`, no `paginación`; `anadir`, no `añadir`).
- Describe el resultado, no el proceso (`paginar-listado-platos`, no `hacer-cambios`).

Ejemplo: fecha `20261215`, issue `42`, "añadir paginación al listado" →
archivo `plans/20261215-42-paginar-listado-platos.md`, rama `42-paginar-listado-platos`.

Si ya existe un plan local con ese nombre, pregunta al usuario con `AskUserQuestion` si quiere sobrescribirlo o usar otro nombre.

### 4. Redactar el plan

Lee [assets/template.md](assets/template.md) y rellena **todas** las secciones sustituyendo los `{{marcadores}}`. Elimina los comentarios HTML de guía de la plantilla en el plan final, **excepto la primera línea** (`<!-- resttek-plan: <nombre> -->`): es la marca con la que `implement-plan` encuentra el plan en la issue.

- **Metadatos**: nombre, rama, issue (`#<num>`), fecha, tipo (`feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`), aplicaciones afectadas y estado `Borrador`.
- **Tarea**: qué se pide y por qué, en 2-4 frases. En un bug: comportamiento actual, comportamiento esperado y pasos para reproducirlo.
- **Contexto**: estado actual del código, archivos implicados (como enlaces relativos) y documentación o convenciones que aplican.
- **Alcance**: qué entra y, de forma explícita, qué queda fuera.
- **Reparto por aplicación**: una fila por grupo de tareas (ver [Agrupar por aplicaciones](#agrupar-por-aplicaciones)).
- **Tareas**:
  - Cada tarea debe poder hacerse en **5-10 minutos**: si es más grande, divídela.
  - Formato checkbox: `- [ ] **T<n>** — <acción concreta en imperativo> (<archivo/s>)`. La numeración `T<n>` es única y correlativa en todo el plan.
  - Agrúpalas **por aplicación** y, dentro de cada grupo, en orden de ejecución (p. ej. modelo → repositorio → servicio → controlador → rutas → docs; o servicio → store → componente → plantilla).
  - Los **tests son tareas propias**, junto a la parte que prueban (no todas al final). En un bug, la primera tarea del grupo afectado es un test que reproduce el fallo. Los frontends no tienen tests unitarios configurados: sus tareas se verifican con el build (`npm run build -w @resttek/<app>`) y, si procede, con una comprobación manual indicada en la tarea.
  - Termina con un grupo **Integración y verificación** con una tarea que ejecute toda la batería de tests (`npm test`) y el build de cada frontend afectado.
- **Criterios de aceptación**: checkboxes verificables y observables (respuesta HTTP, código de estado, test que pasa, comportamiento visible en una pantalla...), no tareas de implementación. Formato `- [ ] **CA<n>** — ...`.
- **Dudas para el usuario**: preguntas cuya respuesta cambia el plan. Para cada una, indica qué supones mientras tanto. Si no hay, escribe "Ninguna".
- **Decisiones tomadas por el agente**: lo que has decidido por tu cuenta y su justificación (nombres, diseño, valores por defecto, qué has dejado fuera...).

#### Agrupar por aplicaciones

Si el plan afecta a **varias aplicaciones**, las tareas se agrupan por aplicación para que luego `implement-plan` pueda repartir cada grupo a un subagente y ejecutarlos **en paralelo**. Para que eso funcione:

1. **Un grupo por aplicación** (`### App: api`, `### App: web-admin`...), y las tareas de un grupo **solo tocan archivos de su propio paquete** (`packages/<app>`). Dos grupos nunca editan el mismo archivo.
2. **Lo compartido va en un grupo `Base`** que se implementa antes y en secuencia: contratos que consumen varias apps (p. ej. un endpoint nuevo de la API que usa un frontend: define la forma de la petición y la respuesta), cambios en `packages/web-shared`, y archivos de la raíz del monorepo (`package.json`, `.gitignore`...). Si un frontend depende de un endpoint nuevo, el grupo `Base` debe fijar el contrato (tipos, rutas, formas JSON) para que el frontend se pueda implementar contra él sin esperar a que la API esté terminada.
3. **Cada grupo es autosuficiente**: sus tareas no pueden depender de tareas de otro grupo de aplicación (solo de `Base`). Si una tarea de un frontend necesita algo que implementa otro grupo, mueve esa pieza a `Base` o anótalo como dependencia en la tabla **Reparto por aplicación**.
4. Si el plan afecta a **una sola aplicación**, usa un único grupo: no hay paralelismo y no hace falta `Base`.
5. Las tareas de integración y verificación (batería completa, builds) van en el grupo final **Integración y verificación**, que se hace tras juntar todo.

### 5. Guardar y presentar

1. Escribe el plan con `Write` en `plans/<nombre>.md` (la carpeta se crea si no existe).
2. Muestra al usuario un resumen breve: ruta del plan, issue, nombre de la rama, aplicaciones afectadas y cómo se reparten (si habrá paralelismo), número de tareas y criterios de aceptación.
3. Si hay dudas pendientes, házselas con `AskUserQuestion` (máximo 4 por llamada). Con las respuestas, actualiza el plan: anota la respuesta en cada duda y ajusta tareas, reparto, alcance y criterios si cambian.

### 6. Subir el plan a la issue

Cuando el plan esté terminado (y actualizado con las respuestas a las dudas, si las hubo), súbelo **como comentario de la issue**, tal cual está el archivo (incluida la marca de la primera línea):

- Plan nuevo: `gh issue comment <num> --body-file plans/<nombre>.md`
- Reemplazo de un plan ya subido (el usuario lo autorizó en el paso 1): edita ese mismo comentario con el `id` obtenido antes, sin crear otro: `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id> -F body=@plans/<nombre>.md`

Después comprueba que quedó subido (`gh api repos/{owner}/{repo}/issues/<num>/comments --jq '.[-1].html_url'` o la URL que devuelva `gh issue comment`) y dale la URL del comentario al usuario.

Si la subida falla (sin permisos, sin red...), **no des el plan por terminado**: explica el error. Sin el comentario en la issue, `implement-plan` se negará a implementar. Si el usuario te pide después cambios en el plan, actualiza el archivo **y** el comentario de la issue (con el `PATCH` anterior).

### 7. Avisar y esperar

1. Avisa en Slack de que el plan está listo (ver [Aviso en Slack](#aviso-en-slack)).
2. No empieces a implementar: indica al usuario que el siguiente paso es `/implement-plan <num_issue>` y espera a que apruebe el plan.

## Aviso en Slack

Cuando el plan esté subido a la issue, publica un mensaje en el canal **`#curso-cc5`** con `mcp__slack__slack_post_message`:

- `channel_id`: `C0CT545TW3T` (ID de `#curso-cc5`). Si la publicación falla porque el canal no existe, busca su ID con `mcp__slack__slack_list_channels` por el nombre `curso-cc5` y reintenta una vez.
- `text`: mensaje breve en español con este formato:

  ```
  :memo: Plan listo para revisar: <nombre del plan>
  • Issue: #<num> (<URL del comentario con el plan>)
  • Archivo: plans/<nombre>.md
  • Rama: <rama>
  • Aplicaciones: <lista> (<"implementación en paralelo" | "una sola aplicación">)
  • Tareas: <n> | Criterios de aceptación: <n>
  • Dudas pendientes: <n, o "ninguna">
  ```

Si el aviso no se puede enviar (el MCP de Slack no está disponible, falta el token...), no reintentes más: díselo al usuario en el resumen y continúa. El aviso nunca debe bloquear la skill.
