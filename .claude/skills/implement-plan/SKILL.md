---
name: implement-plan
description: Implementa una issue de GitHub a partir de su plan (el comentario de la issue generado por plan-feature), tarea a tarea con TDD estricto y con git worktrees. Si el plan reparte el trabajo entre varias aplicaciones, lanza un subagente por aplicación en paralelo, cada uno en su worktree, y los junta en un worktree de integración. Al terminar deja la PR lista para revisar. Si la issue no tiene plan, no implementa nada y se lo dice al usuario. Úsala cuando el usuario pida implementar, ejecutar o llevar a cabo una issue o su plan ("implementa la issue 12", "/implement-plan 12").
argument-hint: <num_issue>
allowed-tools: Read, Edit, Write, Grep, Glob, AskUserQuestion, Agent, Bash(git:*), Bash(npm:*), Bash(npx:*), Bash(node:*), Bash(curl:*), Bash(ls:*), Bash(sleep:*), Bash(kill:*), Bash(gh issue view:*), Bash(gh api:*), Bash(gh pr:*), Bash(gh repo view:*), mcp__slack__slack_post_message, mcp__slack__slack_list_channels
---

# Implementar una issue a partir de su plan

Implementa el plan de una issue de GitHub aplicando **TDD estricto**, siempre en **git worktrees** (nunca en el directorio de trabajo principal) y con un commit por tarea. Al terminar deja la **PR lista para revisar**.

## Contexto actual

- Raíz del repositorio: !`git rev-parse --show-toplevel 2>/dev/null || echo 'no es un repositorio git'`
- Rama actual: !`git branch --show-current 2>/dev/null || echo 'no es un repositorio git'`
- Estado: !`git status --short 2>/dev/null`
- Worktrees existentes: !`git worktree list 2>/dev/null`
- Ramas locales: !`git branch --format='%(refname:short)' 2>/dev/null`
- Repositorio en GitHub: !`gh repo view --json nameWithOwner --jq .nameWithOwner 2>/dev/null || echo 'no se puede acceder al repositorio con gh'`

Issue indicada por el usuario (puede estar vacía): $ARGUMENTS

## Reglas de oro

1. **La issue la indica el usuario.** No elijas ni propongas una por tu cuenta.
2. **Sin plan no se implementa nada.** El plan es el comentario de la issue que sube `plan-feature` (empieza por `<!-- resttek-plan: ... -->`). Si no existe, no crees ramas, worktrees, archivos ni commits: dile al usuario que la issue no tiene plan y que ejecute antes `/plan-feature <num_issue>`. Y detente.
3. **No toques nada (ni ramas, ni worktrees, ni archivos, ni commits, ni push) hasta que el usuario lo autorice de forma explícita en el paso 2.** Hasta entonces solo puedes leer.
4. **Todo el código se escribe en worktrees**, no en el directorio principal. El directorio principal no cambia de rama ni se modifica.

## Cómo trabajar con worktrees

- Los worktrees van dentro de `.claude/worktrees/<rama>/` (carpeta ignorada por git). Layout:
  - `.claude/worktrees/<rama>/integration` → rama `<rama>` (la de la PR).
  - `.claude/worktrees/<rama>/<app>` → rama `<rama>--<app>`, uno por subagente (solo en modo paralelo). El separador es `--` porque git no permite `<rama>` y `<rama>/<app>` a la vez.
- El shell no mantiene el directorio entre llamadas: ejecuta cada comando con **ruta absoluta** (`git -C <worktree> ...`, `cd <worktree> && npm test`) y lee/edita archivos con rutas absolutas dentro del worktree correspondiente. Nunca edites archivos del directorio principal.
- `node_modules` no se comparte entre worktrees: ejecuta `npm install` en cada uno al crearlo.
- La BD SQLite (`*.db`) está ignorada y no viaja con el worktree: si una verificación la necesita, ejecuta `npm run seed` dentro de ese worktree.
- Tus búsquedas (`Grep`/`Glob`) deben acotarse al worktree con el que trabajas, para no mezclar resultados con el directorio principal ni con otros worktrees.

## Pasos

### 1. Leer la issue y comprobar que tiene plan (solo lectura)

1. Si `$ARGUMENTS` no contiene un número de issue (`12`, `#12`...), pregúntalo con `AskUserQuestion` (el usuario lo escribe con "Other") y no sigas sin él.
2. Lee la issue: `gh issue view <num> --json number,title,state,labels,body`. Si falla (no existe, no hay sesión de `gh`...), explícalo y detente. Si está cerrada, avisa y pregunta si quiere continuar.
3. Busca el plan entre los comentarios: `gh api repos/{owner}/{repo}/issues/<num>/comments --paginate --jq '[.[] | select(.body | startswith("<!-- resttek-plan:"))] | last'`.
   - **Si no hay ningún comentario con la marca: no hay plan. Para aquí**, sin tocar nada, y dile al usuario: "La issue #N no tiene plan, así que no puedo implementarla. Ejecuta `/plan-feature N` para crearlo y subirlo a la issue." (Un plan local en `plans/` que no esté subido a la issue **no cuenta**.)
   - Si hay varios, usa el último y menciónalo.
4. Guarda el `id` del comentario (lo necesitarás al final para actualizarlo) y su `body` (el plan completo). Extrae del plan:
   - El **nombre del plan** (marca de la primera línea) y la **rama git** (fila `Rama git` de los metadatos).
   - Los **grupos de tareas** (`### Base`, `### App: <app>`, `### Integración y verificación`), sus **tareas** (`- [ ] **T<n>** — ...`) y cuáles ya están marcadas `[x]` (se saltan: permite retomar un plan a medias).
   - La tabla **Reparto por aplicación** y los **criterios de aceptación** (`- [ ] **CA<n>** — ...`).
   - Las **dudas para el usuario** que sigan con respuesta _pendiente_.
5. Si el plan no indica la rama, o le faltan tareas, criterios o el reparto por aplicación, avisa al usuario y detente (que regenere el plan con `plan-feature`).
6. Lee el `CLAUDE.md` del proyecto y la documentación que el plan referencie: sus convenciones (estilo, capas, nombres, tests) son obligatorias en todo el código que se escriba.
7. Decide el **modo**:
   - **Modo paralelo**: hay **dos o más** grupos `App: <app>` con tareas pendientes. Un subagente por aplicación.
   - **Modo secuencial**: hay un único grupo de aplicación. Lo implementas tú en el worktree de integración.

### 2. Pedir autorización

1. Muestra un resumen breve: issue, plan, rama y PR que se van a crear (`<rama>` → `development`), modo (secuencial o paralelo, y qué aplicaciones), worktrees que se crearán, número de tareas pendientes y de criterios, y las dudas pendientes (con la suposición que se aplicará).
2. Indica de forma explícita que al terminar se hará **push de la rama** y se **abrirá la PR** contra `development`.
3. Pregunta con `AskUserQuestion` si puedes empezar. **Si no lo autoriza, detente sin tocar nada.**

### 3. Preparar los worktrees

Los cambios sin commitear del directorio principal no se tocan: los worktrees salen de `development`, no del estado del directorio.

1. Asegura que existe `development`:
   - Si existe en local, úsala. Si solo existe en el remoto (`git ls-remote --heads origin development`), crea la rama local siguiéndola: `git branch --track development origin/development` (sin cambiar de rama en el directorio principal).
   - Si no existe, créala desde `main` o, si no existe `main`, desde `master`: `git branch development <main|master>`. Si no existe ninguna, avisa y detente.
2. Crea el **worktree de integración** desde `development`:
   `git worktree add -b <rama> .claude/worktrees/<rama>/integration development`
   - Si la rama `<rama>` ya existe (o el worktree), pregunta con `AskUserQuestion` si se retoma (`git worktree add .claude/worktrees/<rama>/integration <rama>`) o se cancela. No la borres ni la sobrescribas.
3. Ejecuta `npm install` en el worktree de integración.
4. Pon en el worktree de integración el plan tal cual está en la issue, en `plans/<nombre>.md` (con `Write`), cambia su **Estado** a `En curso` y commitea: `docs(plans): añadir el plan de la issue #<num>` (si el archivo ya existe en la rama porque se retoma, no lo sobrescribas: trabaja con el que hay en la rama).

### 4. Implementar

#### Bucle TDD de una tarea

Lo usa quien implemente (tú en modo secuencial y en `Base`; cada subagente en su grupo). Para cada tarea pendiente, en el orden del plan:

1. **Rojo**: escribe primero el test que describe el comportamiento de la tarea, siguiendo el estilo de los tests existentes (junto al código, `packages/api/src/**/*.test.ts`). Ejecuta solo ese test (`cd <worktree>/packages/api && npx vitest run <archivo> -t "<nombre>"`) y **comprueba que falla, y que falla por el motivo esperado** (no por un error de sintaxis o un import roto). Si pasa sin cambiar el código, el test no prueba nada nuevo: corrígelo.
2. **Verde**: escribe el código **mínimo** para que el test pase. Ejecútalo de nuevo y comprueba que pasa.
3. **Refactor**: limpia el código y el test sin cambiar el comportamiento, respetando las convenciones del proyecto.
4. Ejecuta **toda** la batería del paquete (`npm test` en el worktree). Si algo se rompe, arréglalo antes de seguir.
5. Haz el commit (ver [Commits](#commits)).

Casos especiales:

- **Tarea de código seguida de su tarea de tests** (p. ej. "T3 — implementar X" y "T4 — añadir tests de X"): con TDD el test va primero, así que hazlas como **un único ciclo** rojo-verde-refactor y un solo commit.
- **Tareas de frontend** (`web-admin`, `web-empleados`, `web-clientes`, `web-shared`): no hay tests unitarios configurados. Si la tarea no tiene un comportamiento que se pueda testear, impleméntala, comprueba que compila (`npm run build -w @resttek/<app>` desde el worktree) y commitea. Si el plan pide un test (p. ej. e2e), aplica igualmente rojo-verde.
- **Tarea sin comportamiento testeable** (documentación, configuración, renombrados...): hazla sin test, comprueba que nada se rompe (`npm test`, y el build si toca un frontend) y commitea.
- **Bloqueos**: si una tarea no se puede completar (contradice el código real, el plan es ambiguo, un test no se consigue poner en verde...), no la marques, no la fuerces y no sigas con las siguientes: explica el problema y pregunta al usuario cómo continuar (un subagente se lo comunica a ti en su informe y tú se lo trasladas al usuario).

Las tareas se marcan en el plan (`- [ ]` → `- [x]`) **solo en el worktree de integración** y las marca quien orquesta (tú), nunca los subagentes: así no hay conflictos al juntar ramas.

#### Modo secuencial (una aplicación)

Implementa en el worktree de integración, con el bucle TDD, las tareas del grupo `Base` (si lo hay), del grupo de la aplicación y las de **Integración y verificación**. Tras cada commit de tarea, marca la tarea en el plan y recoge el cambio del plan en ese mismo commit (o en uno `docs(plans)` aparte). Salta al paso 5.

#### Modo paralelo (varias aplicaciones)

1. **Base, en secuencia**: implementa tú las tareas del grupo `Base` en el worktree de integración con el bucle TDD, marcándolas y commiteando. Los worktrees de los subagentes tienen que salir **después**, para que partan con la base ya hecha.
2. **Un worktree por subagente**, desde el HEAD de integración, para cada grupo `App: <app>` con tareas pendientes:
   `git worktree add -b <rama>--<app> .claude/worktrees/<rama>/<app> <rama>` y `npm install` dentro de cada uno.
3. **Lanza todos los subagentes en un único mensaje** (varias llamadas a `Agent` a la vez, `subagent_type: general-purpose`) para que corran en paralelo. Cada prompt es autosuficiente (no ven esta conversación) e incluye:
   - Objetivo: implementar el grupo `App: <app>` del plan de la issue #<num>, con TDD estricto.
   - La **ruta absoluta de su worktree** y su rama. Solo trabaja ahí: no toca el directorio principal, el worktree de integración ni los de otras aplicaciones, y no hace `push`, ni `merge`, ni `checkout` de otras ramas.
   - Que solo edita archivos de `packages/<app>`. Si necesita cambiar algo fuera, se detiene y lo informa como bloqueo.
   - Sus **tareas** (texto exacto de cada `T<n>`) y los criterios de aceptación que le afectan, más lo esencial del contexto del plan (contratos de la API definidos en `Base`, archivos implicados, convenciones del `CLAUDE.md` y de `docs/`).
   - Las reglas de esta skill: [Cómo trabajar con worktrees](#cómo-trabajar-con-worktrees), el [bucle TDD](#bucle-tdd-de-una-tarea) con sus casos especiales y las reglas de [Commits](#commits) (un commit por tarea, mensajes Conventional Commits, sin preguntar al usuario).
   - Que **no edita el plan** ni marca tareas.
   - Qué devolver: lista de tareas completadas (`T<n>` y hash del commit), resultado de la batería de tests y/o el build, y cualquier bloqueo, duda o desviación del plan.
4. **Espera** a que terminen (te llegará una notificación por cada subagente; no hagas polling).
5. **Junta el trabajo en el worktree de integración**, de uno en uno:
   `git -C .claude/worktrees/<rama>/integration merge --no-ff <rama>--<app> -m "merge(<app>): integrar las tareas de <app> de la issue #<num>"`
   - Como los grupos solo tocan su paquete, no debería haber conflictos. Si los hay, resuélvelos si son triviales; si no, pregunta al usuario.
   - Si un subagente informó de un bloqueo, integra solo lo que dejó commiteado y completo, deja sin marcar las tareas pendientes y pregunta al usuario cómo seguir (no continúes al paso 5 hasta resolverlo).
   - Tras cada merge, marca en el plan del worktree de integración las tareas que ese subagente completó y commitea el plan (`docs(plans): marcar las tareas de <app>`).
6. **Integración y verificación**: en el worktree de integración, ejecuta las tareas del grupo final (`npm test` completo y `npm run build -w @resttek/<app>` de cada frontend afectado) con el bucle de casos especiales. Si algo falla por la combinación de las partes, corrígelo tú en integración con su commit.

### 5. Validar los criterios de aceptación

Cuando todas las tareas estén marcadas, en el worktree de integración:

1. Comprueba cada criterio de aceptación de forma **observable**: ejecutando tests o el build, o arrancando lo necesario en segundo plano en puertos libres (la API admite `PORT=3999`; haz `npm run seed` antes si hace falta BD) y verificando con `curl` respuestas y códigos de estado. Para los procesos que arranques cuando acabes.
2. Marca cada criterio `[x]` en cuanto lo valides. Si alguno no se cumple, déjalo sin marcar y anota debajo el motivo.
3. Si todos se cumplen, cambia el **Estado** del plan a `Implementado`.
4. Haz un commit final con el plan actualizado (`docs(plans): validar los criterios de aceptación de la issue #<num>`).

### 6. Dejar la PR lista para revisar

1. Comprueba que la rama está limpia (`git -C <integración> status --short`) y haz el push: `git -C .claude/worktrees/<rama>/integration push -u origin <rama>`.
2. Comprueba si ya existe una PR de esa rama: `gh pr list --head <rama> --state open --json number,url`. Si existe, actualízala (`gh pr edit`) en lugar de crear otra.
3. Crea la PR contra `development`: `gh pr create --base development --head <rama> --title "<título>" --body "$(cat <<'EOF' ... EOF)"`.
   - **Título**: Conventional Commits, en español, ≤ 72 caracteres (p. ej. `feat(dishes): paginar el listado de platos`).
   - **Cuerpo**, en español, con: `Closes #<num>`; un resumen de qué se ha hecho y por qué; las aplicaciones afectadas; la lista de **criterios de aceptación** con su estado (`- [x]` / `- [ ]`); cómo probarlo; la ruta del plan (`plans/<nombre>.md`); y las suposiciones o desviaciones respecto al plan. Termina con la línea `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
   - **Lista para revisar**: **no** la crees como borrador cuando todas las tareas están hechas y todos los criterios validados. Si queda algún criterio sin cumplir o una tarea sin hacer, créala con `--draft`, explícalo en el cuerpo y díselo al usuario.
   - **Nunca hagas merge** de la PR.
4. Actualiza el comentario del plan en la issue con el plan final (tareas y criterios marcados): `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id> -F body=@<worktree integración>/plans/<nombre>.md`.

### 7. Limpieza de worktrees

1. En modo paralelo, elimina los worktrees y las ramas de los subagentes (ya integradas): `git worktree remove .claude/worktrees/<rama>/<app>` y `git branch -d <rama>--<app>`. Si `-d` se niega porque la rama no está integrada, no fuerces: avísalo al usuario.
2. **Deja el worktree de integración** (para que el usuario pueda revisar o aplicar cambios de la PR) e indícale cómo quitarlo cuando se mergee: `git worktree remove .claude/worktrees/<rama>/integration`.

### 8. Aviso en Slack

Cuando la PR esté preparada, publica un mensaje en el canal **`#curso-cc5`** con `mcp__slack__slack_post_message`:

- `channel_id`: `C0CT545TW3T` (ID de `#curso-cc5`). Si la publicación falla porque el canal no existe, busca su ID con `mcp__slack__slack_list_channels` por el nombre `curso-cc5` y reintenta una vez.
- `text`: mensaje breve en español con este formato:

  ```
  :white_check_mark: PR lista para revisar: <nombre del plan>
  • Issue: #<num> | PR: <URL de la PR>
  • Rama: <rama> (→ development) | Modo: <secuencial | paralelo: apps>
  • Tareas: <completadas>/<total> | Commits: <n>
  • Criterios de aceptación: <validados>/<total>
  • Estado del plan: <Implementado | En curso>
  ```

  Si algún criterio no se cumple (PR en borrador), usa `:warning:` en lugar de `:white_check_mark:` y añade una línea con los criterios que fallan y el motivo resumido.

Avisa también si la implementación se detiene por un **bloqueo** (ver casos especiales del bucle TDD), con `:no_entry:`, la tarea bloqueada y el motivo, para que el equipo sepa que necesita intervención.

Si el aviso no se puede enviar (el MCP de Slack no está disponible, falta el token...), no reintentes más: díselo al usuario en el resumen final y continúa. El aviso nunca debe bloquear la skill.

### 9. Resumen final

Muestra al usuario un resumen **breve**:

- Issue, rama, URL de la PR y si está lista para revisar o en borrador (y por qué).
- Modo usado (secuencial/paralelo) y, en paralelo, qué subagente hizo qué.
- Tareas completadas y número de commits.
- Criterios de aceptación validados y los que no se cumplen (con el motivo).
- Suposiciones aplicadas sobre dudas pendientes y cualquier desviación del plan.
- Worktrees que quedan y cómo quitarlos. Si en el directorio principal hay una copia local sin commitear de `plans/<nombre>.md`, recuérdale que puede borrarla: el plan ya viaja en la rama de la PR y chocará al hacer merge.
- Si se envió el aviso a Slack.

## Commits

- Un commit por tarea, con el plan incluido cuando lo marque el orquestador. **No uses el slash command `commit`** dentro de esta skill: ejecuta `git` sobre el directorio de la sesión (no sobre el worktree) y además pregunta al usuario por cada mensaje. Sigue sus mismas reglas (Conventional Commits 1.0.0, ver `.claude/commands/commit.md`): mensaje ya aprobado, sin preguntar.
- Haz los commits con `git -C <worktree> ...`. Añade los archivos de forma explícita (`git -C <worktree> add <test> <código> <plan>`), nunca `git add -A`, y nunca la BD (`*.db`) ni secretos (`.env*`).
- Mensaje con heredoc: tipo según la tarea (`feat`, `fix`, `refactor`, `test`, `docs`...), ámbito de la capa, recurso o aplicación afectada, descripción en imperativo en español (≤ 72 caracteres en la primera línea) y la tarea en el cuerpo o footer, p. ej.:

  ```
  feat(services): añadir consulta paginada de platos

  Refs: T3, T4 del plan 20261215-42-paginar-listado-platos (#42)
  ```
- Termina cada mensaje con la línea de atribución indicada por la configuración de Claude Code (`Co-Authored-By: ...`), si la hay.
