---
name: plan-feature
description: Genera un plan de implementación en Markdown (guardado en plans/ en la raíz del proyecto) para una nueva funcionalidad, la corrección de un bug, un refactor o cualquier cambio en el código, a partir de la plantilla assets/template.md. Úsala cuando el usuario pida planificar, diseñar o desglosar en tareas un trabajo antes de implementarlo ("planifica", "haz un plan", "plan para la issue #N", "cómo implementarías...").
argument-hint: <num_issue> <descripción de la funcionalidad o del bug>
allowed-tools: Read, Grep, Glob, Write, AskUserQuestion, Bash(date:*), Bash(ls:*), Bash(git log:*), Bash(git status:*), Bash(gh issue view:*), mcp__slack__slack_post_message, mcp__slack__slack_list_channels
---

# Plan de implementación

Genera un plan de implementación detallado y lo guarda en `plans/` en la raíz del proyecto. **Esta skill solo planifica: no modifica código, no crea ramas ni hace commits.**

## Contexto actual

- Fecha (yyyyMMdd): !`date +%Y%m%d`
- Planes existentes: !`ls plans 2>/dev/null || echo 'todavía no existe la carpeta plans'`
- Últimos commits: !`git log --oneline -5 2>/dev/null || echo 'no es un repositorio git'`

Petición del usuario (puede estar vacía): $ARGUMENTS

## Pasos

### 1. Entender la petición

1. Extrae de los argumentos el **número de issue** (`#12`, `12`, `issue 12`...) y la **descripción** del trabajo.
2. Si hay número de issue, intenta leerla con `gh issue view <num> --json title,body,labels`. Si falla (no hay `gh`, no hay remoto...), sigue con la descripción del usuario y no insistas.
3. Si falta la descripción, o no se entiende qué hay que hacer, pregunta con `AskUserQuestion` antes de seguir.
4. Si no hay número de issue, pregúntalo con `AskUserQuestion` ofreciendo la opción "Sin issue". Si no hay issue, usa `000` como número y anótalo en **Decisiones tomadas por el agente**.

### 2. Investigar el código

1. Lee el `CLAUDE.md` del proyecto y la documentación que referencie y sea relevante para la tarea (por ejemplo `docs/`).
2. Localiza con `Grep`/`Glob` y lee los archivos implicados: rutas, controladores, servicios, repositorios, modelos, middlewares, tests existentes...
3. Si es un bug, identifica la causa probable y dónde se reproduce.
4. Anota las convenciones del proyecto que afecten a la implementación (estilo, capas, nombres, tests) para respetarlas en las tareas.

### 3. Calcular el nombre del plan

- **Nombre del archivo**: `<yyyyMMdd>-<num_issue>-<breve_descripcion>.md`
- **Rama git**: el mismo nombre **sin la fecha**: `<num_issue>-<breve_descripcion>`

Reglas para `<breve_descripcion>`:

- kebab-case, en minúsculas, de 2 a 5 palabras.
- Sin tildes, `ñ` ni caracteres especiales (`paginacion`, no `paginación`; `anadir`, no `añadir`).
- Describe el resultado, no el proceso (`paginar-listado-vendehumos`, no `hacer-cambios`).

Ejemplo: fecha `20261215`, issue `42`, "añadir paginación al listado" →
archivo `plans/20261215-42-paginar-listado-vendehumos.md`, rama `42-paginar-listado-vendehumos`.

Si ya existe un plan con ese nombre, pregunta al usuario con `AskUserQuestion` si quiere sobrescribirlo o usar otro nombre.

### 4. Redactar el plan

Lee [assets/template.md](assets/template.md) y rellena **todas** las secciones sustituyendo los `{{marcadores}}`. Elimina los comentarios HTML de guía de la plantilla en el plan final.

- **Metadatos**: nombre, rama, issue, fecha, tipo (`feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`) y estado `Borrador`.
- **Tarea**: qué se pide y por qué, en 2-4 frases. En un bug: comportamiento actual, comportamiento esperado y pasos para reproducirlo.
- **Contexto**: estado actual del código, archivos implicados (como enlaces relativos) y documentación o convenciones que aplican.
- **Alcance**: qué entra y, de forma explícita, qué queda fuera.
- **Tareas**:
  - Cada tarea debe poder hacerse en **5-10 minutos**: si es más grande, divídela.
  - Formato checkbox: `- [ ] **T<n>** — <acción concreta en imperativo> (<archivo/s>)`.
  - Agrúpalas por fases en orden de ejecución (p. ej. modelo → repositorio → servicio → controlador → rutas → docs).
  - Los **tests son tareas propias**, junto a la parte que prueban (no todas al final). En un bug, la primera tarea es un test que reproduce el fallo.
  - Termina con una tarea que ejecute toda la batería de tests del proyecto.
- **Criterios de aceptación**: checkboxes verificables y observables (respuesta HTTP, código de estado, test que pasa...), no tareas de implementación. Formato `- [ ] **CA<n>** — ...`.
- **Dudas para el usuario**: preguntas cuya respuesta cambia el plan. Para cada una, indica qué supones mientras tanto. Si no hay, escribe "Ninguna".
- **Decisiones tomadas por el agente**: lo que has decidido por tu cuenta y su justificación (nombres, diseño, valores por defecto, qué has dejado fuera...).

### 5. Guardar y presentar

1. Escribe el plan con `Write` en `plans/<nombre>.md` (la carpeta se crea si no existe).
2. Muestra al usuario un resumen breve: ruta del plan, nombre de la rama, número de tareas y criterios de aceptación.
3. Si hay dudas pendientes, házselas con `AskUserQuestion` (máximo 4 por llamada). Con las respuestas, actualiza el plan: anota la respuesta en cada duda y ajusta tareas, alcance y criterios si cambian.
4. Avisa en Slack de que el plan está listo (ver [Aviso en Slack](#aviso-en-slack)).
5. No empieces a implementar: espera a que el usuario apruebe el plan.

## Aviso en Slack

Cuando el plan esté guardado (y actualizado con las respuestas a las dudas, si las hubo), publica un mensaje en el canal **`#curso-cc5`** con `mcp__slack__slack_post_message`:

- `channel_id`: `C0CT545TW3T` (ID de `#curso-cc5`). Si la publicación falla porque el canal no existe, busca su ID con `mcp__slack__slack_list_channels` por el nombre `curso-cc5` y reintenta una vez.
- `text`: mensaje breve en español con este formato:

  ```
  :memo: Plan listo para revisar: <nombre del plan>
  • Archivo: plans/<nombre>.md
  • Rama: <rama>
  • Issue: <#num o "sin issue">
  • Tareas: <n> | Criterios de aceptación: <n>
  • Dudas pendientes: <n, o "ninguna">
  ```

Si el aviso no se puede enviar (el MCP de Slack no está disponible, falta el token...), no reintentes más: díselo al usuario en el resumen y continúa. El aviso nunca debe bloquear la skill.
