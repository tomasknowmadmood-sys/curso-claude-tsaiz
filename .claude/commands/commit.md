---
description: Crea un commit siguiendo la especificación de Conventional Commits
argument-hint: [tipo(ámbito)?: descripción opcional]
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Bash(git rev-parse:*), Bash(echo:*)
---

# Commit con Conventional Commits

## Contexto actual

- ¿Es un repositorio git?: !`git rev-parse --is-inside-work-tree 2>/dev/null || echo 'el repositorio no está inicializado'`
- Estado: !`git status --short 2>/dev/null || echo 'el repositorio no está inicializado'`
- Cambios en staging: !`git diff --cached --stat 2>/dev/null || echo 'el repositorio no está inicializado'`
- Cambios sin staging: !`git diff --stat 2>/dev/null || echo 'el repositorio no está inicializado'`
- Últimos commits (para seguir el estilo): !`git log --oneline -10 2>/dev/null || echo 'el repositorio no está inicializado'`

Argumentos del usuario (pueden estar vacíos): $ARGUMENTS

## Tarea

Crea un commit cuyo mensaje cumpla la especificación [Conventional Commits 1.0.0](https://www.conventionalcommits.org/es/v1.0.0/).

### Pasos

1. Si en el contexto aparece "el repositorio no está inicializado", no es un repositorio git: avisa al usuario, ofrécele ejecutar `git init` y detente hasta que lo autorice (no ejecutes `git init` sin permiso).
2. Revisa los cambios con `git diff --cached` (y `git diff` si no hay nada en staging).
3. Si no hay nada en staging, añade los archivos relevantes con `git add <archivos>` de forma explícita. Nunca añadas archivos con secretos (`.env`, credenciales) ni archivos ignorados como `vendehumos.db`.
4. Si los cambios mezclan propósitos distintos (p. ej. una feature y un fix no relacionados), propón dividirlos en varios commits.
5. Si el usuario pasó argumentos, úsalos como base del mensaje, corrigiendo el formato si no cumple la especificación.
6. Antes de hacer el commit, muestra el mensaje que has preparado al usuario, y preguntale con la tool `askUserQuestion` si le parece bien. Si te dice que no, entonces preparas otro mensaje y le vuelves a preguntar. Cuando acepte el que le muestras, entonces continua con los siguientes pasos.
7. Ejecuta el commit usando un heredoc para preservar el formato:
   ```bash
   git commit -m "$(cat <<'EOF'
   tipo(ámbito): descripción

   cuerpo opcional

   footer opcional
   EOF
   )"
   ```
8. Muestra el resultado con `git log -1 --stat`.

### Formato del mensaje

```
<tipo>[ámbito opcional][!]: <descripción>

[cuerpo opcional]

[footer(s) opcional(es)]
```

### Tipos permitidos

| Tipo       | Uso                                                        |
|------------|------------------------------------------------------------|
| `feat`     | Nueva funcionalidad (MINOR en SemVer)                      |
| `fix`      | Corrección de un bug (PATCH en SemVer)                     |
| `docs`     | Solo documentación                                         |
| `style`    | Formato, espacios, punto y coma… sin cambios de lógica     |
| `refactor` | Cambio de código que ni corrige un bug ni añade funcionalidad |
| `perf`     | Mejora de rendimiento                                      |
| `test`     | Añadir o corregir tests                                    |
| `build`    | Sistema de build o dependencias (npm, package.json)        |
| `ci`       | Configuración de integración continua                      |
| `chore`    | Tareas de mantenimiento que no tocan el código fuente      |
| `revert`   | Revierte un commit anterior                                |

### Reglas

- **Tipo** en minúsculas, obligatorio.
- **Ámbito** opcional, en minúsculas y entre paréntesis, indicando la zona afectada. En este proyecto suelen ser capas o recursos: `controllers`, `services`, `repositories`, `models`, `middlewares`, `routes`, `db`, `vendehumos`, `health`…
- **Descripción** en imperativo, sin mayúscula inicial, sin punto final y de 72 caracteres como máximo en toda la primera línea.
- **Cuerpo** opcional, separado por una línea en blanco: explica el *qué* y el *porqué*, no el *cómo*.
- **Breaking changes**: añade `!` tras el tipo/ámbito (`feat(api)!: ...`) y/o un footer `BREAKING CHANGE: <descripción>`.
- **Footers** con formato `Token: valor` (p. ej. `Refs: #123`, `Closes: #45`).
- Escribe el mensaje en español salvo que el historial del repositorio use otro idioma.

### Ejemplos

```
feat(vendehumos): añadir paginación al listado
```

```
fix(repositories): evitar inyección SQL en el filtro por categoría
```

```
refactor(routes)!: mover los endpoints a /api/v1

BREAKING CHANGE: las rutas /vendehumos pasan a /api/v1/vendehumos
```
