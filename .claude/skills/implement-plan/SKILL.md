---
name: implement-plan
description: Implementa un plan de implementación ya existente (normalmente generado con plan-feature y guardado en plans/) tarea a tarea con TDD estricto, en una rama nueva sacada de development, marcando cada tarea y criterio de aceptación en el plan y haciendo un commit por tarea. Úsala cuando el usuario pida implementar, ejecutar o llevar a cabo un plan ("implementa el plan", "ejecuta plans/...", "/implement-plan <plan>").
argument-hint: <ruta del plan, p. ej. plans/20261215-42-paginar-listado-vendehumos.md>
allowed-tools: Read, Edit, Write, Grep, Glob, AskUserQuestion, Skill, Bash(git:*), Bash(npm:*), Bash(npx:*), Bash(node:*), Bash(curl:*), Bash(ls:*), Bash(sleep:*), Bash(kill:*), mcp__slack__slack_post_message, mcp__slack__slack_list_channels
---

# Implementar un plan

Implementa un plan de `plans/` tarea a tarea aplicando **TDD estricto**, en su propia rama y con un commit por tarea.

## Contexto actual

- Rama actual: !`git branch --show-current 2>/dev/null || echo 'no es un repositorio git'`
- Estado: !`git status --short 2>/dev/null`
- Ramas locales: !`git branch --format='%(refname:short)' 2>/dev/null`
- Planes disponibles: !`ls plans 2>/dev/null || echo 'no existe la carpeta plans'`

Plan indicado por el usuario (puede estar vacío): $ARGUMENTS

## Regla de oro

**No toques nada (ni ramas, ni archivos, ni commits) hasta que el usuario lo autorice de forma explícita en el paso 2.** Hasta entonces solo puedes leer.

## Pasos

### 1. Recibir y leer el plan

1. El usuario tiene que indicar el plan. Si `$ARGUMENTS` está vacío o no corresponde a un archivo existente, pregúntale cuál con `AskUserQuestion` (ofrece como opciones los planes de `plans/`) y no sigas hasta tenerlo.
2. Lee el plan completo y extrae:
   - La **rama git** (fila `Rama git` de los metadatos).
   - Las **tareas** (`- [ ] **T<n>** — ...`) en orden, y cuáles ya están marcadas `[x]` (se saltan: permite retomar un plan a medias).
   - Los **criterios de aceptación** (`- [ ] **CA<n>** — ...`).
   - Las **dudas para el usuario** que sigan con respuesta _pendiente_.
3. Si el plan no indica la rama, o le faltan tareas o criterios, avisa al usuario y detente.
4. Lee el `CLAUDE.md` del proyecto y la documentación que el plan referencie: sus convenciones (estilo, capas, nombres, tests) son obligatorias en todo el código que escribas.

### 2. Pedir autorización

1. Muestra un resumen breve: plan, rama que se va a crear, número de tareas pendientes y de criterios, y las dudas pendientes (con la suposición que se aplicará).
2. Si `git status` muestra cambios sin commitear, indícalo: habrá que resolverlos antes de cambiar de rama.
3. Pregunta con `AskUserQuestion` si puedes empezar. **Si no lo autoriza, detente sin tocar nada.**

### 3. Preparar la rama

1. Si hay cambios sin commitear, pregunta al usuario qué hacer (commitearlos, `git stash` o cancelar). Nunca los descartes.
2. Asegura que existe `development`:
   - Si existe en local, úsala. Si solo existe en el remoto (`git ls-remote --heads origin development`), créala siguiéndola: `git switch -c development --track origin/development`.
   - Si no existe, créala desde `main` o, si no existe `main`, desde `master`: `git branch development <main|master>`. Si no existe ninguna de las dos, avisa al usuario y detente.
3. Crea la rama del plan desde `development`: `git switch -c <rama> development`.
   - Si la rama ya existe, pregunta al usuario si quiere continuar en ella (retomar el plan) o cancelar. No la borres ni la sobrescribas.
4. Si es posible, cambia en el plan el **Estado** de los metadatos a `En curso`.

### 4. Implementar las tareas, una a una, con TDD estricto

Para cada tarea pendiente, en el orden del plan:

1. **Rojo**: escribe primero el test que describe el comportamiento de la tarea (en `tests/`, siguiendo el estilo de los tests existentes). Ejecuta solo ese test (`npx vitest run <archivo> -t "<nombre>"`) y **comprueba que falla, y que falla por el motivo esperado** (no por un error de sintaxis o un import roto). Si pasa sin cambiar el código, el test no prueba nada nuevo: corrígelo.
2. **Verde**: escribe el código **mínimo** para que el test pase. Ejecútalo de nuevo y comprueba que pasa.
3. **Refactor**: limpia el código y el test sin cambiar el comportamiento, respetando las convenciones del proyecto.
4. Ejecuta **toda** la batería (`npm test`). Si algo se rompe, arréglalo antes de seguir.
5. Marca la tarea en el plan: `- [ ]` → `- [x]`.
6. Haz el commit (ver [Commits](#commits)) incluyendo el test, el código y el plan.

Casos especiales:

- **Tarea de código seguida de su tarea de tests** (p. ej. "T3 — implementar X" y "T4 — añadir tests de X"): con TDD el test va primero, así que hazlas como **un único ciclo** rojo-verde-refactor, marca ambas y haz un solo commit.
- **Tarea sin comportamiento testeable** (documentación, configuración, renombrados...): hazla sin test, ejecuta `npm test` para comprobar que nada se rompe, marca y commitea.
- **Tarea "ejecutar toda la batería de tests"**: ejecuta `npm test`; si pasa, márcala y commitea el plan.
- **Bloqueos**: si una tarea no se puede completar (contradice el código real, el plan es ambiguo, un test no se consigue poner en verde...), no la marques, no la fuerces y no sigas con las siguientes: explica el problema al usuario y pregúntale cómo continuar.

### 5. Validar los criterios de aceptación

Cuando todas las tareas estén marcadas:

1. Comprueba cada criterio de aceptación de forma **observable**: ejecutando tests, o arrancando el servidor en segundo plano en un puerto libre (`PORT=3999 npm start`) y haciendo peticiones con `curl` para verificar respuestas y códigos de estado. Para el servidor cuando acabes.
2. Marca cada criterio `[x]` en cuanto lo valides. Si alguno no se cumple, déjalo sin marcar y anota debajo el motivo.
3. Si todos se cumplen, cambia el **Estado** del plan a `Implementado`.
4. Haz un commit final con el plan actualizado (p. ej. `docs(plans): validar criterios de aceptación de <rama>`).

### 6. Aviso en Slack

Cuando termine la implementación (tras el commit final del paso 5), publica un mensaje en el canal **`#curso-cc5`** con `mcp__slack__slack_post_message`:

- `channel_id`: `C0CT545TW3T` (ID de `#curso-cc5`). Si la publicación falla porque el canal no existe, busca su ID con `mcp__slack__slack_list_channels` por el nombre `curso-cc5` y reintenta una vez.
- `text`: mensaje breve en español con este formato:

  ```
  :white_check_mark: Implementación terminada: <nombre del plan>
  • Rama: <rama> (desde development)
  • Tareas: <completadas>/<total> | Commits: <n>
  • Criterios de aceptación: <validados>/<total>
  • Estado del plan: <Implementado | En curso>
  ```

  Si algún criterio no se cumple, usa `:warning:` en lugar de `:white_check_mark:` y añade una línea con los criterios que fallan y el motivo resumido.

Avisa también si la implementación se detiene por un **bloqueo** (ver casos especiales del paso 4), con `:no_entry:`, la tarea bloqueada y el motivo, para que el equipo sepa que necesita intervención.

Si el aviso no se puede enviar (el MCP de Slack no está disponible, falta el token...), no reintentes más: díselo al usuario en el resumen final y continúa. El aviso nunca debe bloquear la skill.

### 7. Resumen final

Muestra al usuario un resumen **breve**:

- Rama creada y desde dónde salió (y si hubo que crear `development`).
- Tareas completadas y número de commits.
- Criterios de aceptación validados y los que no se cumplen (con el motivo).
- Suposiciones aplicadas sobre dudas pendientes y cualquier desviación del plan.
- Si se envió el aviso a Slack.

No hagas push ni abras pull requests salvo que el usuario lo pida.

## Commits

- Usa el slash command `commit` (con la herramienta `Skill`, pasando como argumento el mensaje ya preparado) para que el mensaje siga Conventional Commits y las reglas del proyecto.
- **No pidas confirmación al usuario por cada mensaje**: dentro de esta skill, el mensaje se considera aprobado, así que **sáltate el paso 6 de `commit`** (la pregunta con `AskUserQuestion`) para no bloquear el desarrollo.
- Añade los archivos de forma explícita (`git add <test> <código> <plan>`), nunca `git add -A`, y nunca la BD (`vendehumos.db`) ni secretos.
- Mensaje: tipo según la tarea (`feat`, `fix`, `refactor`, `test`, `docs`...), ámbito de la capa o recurso afectado y la tarea en el cuerpo o footer, p. ej.:

  ```
  feat(repositories): añadir consulta paginada de vendehumos

  Refs: T3, T4 del plan 20261215-42-paginar-listado-vendehumos
  ```
