#!/usr/bin/env bash
# PreToolUse hook (Bash): detecta la ejecución de los tests (npm test, npx vitest run...)
# y reescribe el comando para que pase por run-tests-filtered.sh, de modo que al agente
# solo le llegan los bloques de error y el resumen, no los tests que pasan.
#
# Se hace en PreToolUse y no en PostToolUse porque, cuando los tests fallan, el comando
# termina con exit != 0 y Claude Code dispara PostToolUseFailure, que no permite
# reemplazar la salida (solo añadir contexto): el agente seguiría viendo todo el texto.

set -euo pipefail

input="$(cat)"

[[ "$(jq -r '.tool_name // empty' <<<"$input")" == "Bash" ]] || exit 0

command="$(jq -r '.tool_input.command // empty' <<<"$input")"
background="$(jq -r '.tool_input.run_in_background // false' <<<"$input")"

[[ "$background" == "false" ]] || exit 0

# Ya reescrito (evita bucles)
[[ "$command" != *run-tests-filtered.sh* ]] || exit 0

# Modo watch: no termina, no tiene sentido filtrarlo
if grep -Eq '(test:watch|--watch|[[:space:]]-w([[:space:]]|$))' <<<"$command"; then
  exit 0
fi

# Solo comandos de tests "simples": opcional `cd dir &&` + npm/pnpm/yarn/bun [run] test[:x] [args]
# o [npx] vitest [run] [args]. Los argumentos no pueden llevar operadores de shell, para no
# filtrar la salida de otros comandos encadenados.
args='([[:space:]]+[^;&|<>`$()]*)?'
pkg_regex="(npm|pnpm|yarn|bun)[[:space:]]+(run(-script)?[[:space:]]+)?(test|t)(:[A-Za-z0-9_-]+)?${args}"
vitest_regex="(npx[[:space:]]+|pnpm[[:space:]]+exec[[:space:]]+)?vitest([[:space:]]+run)?${args}"
cd_prefix='(cd[[:space:]]+[^;&|<>`$()]+&&[[:space:]]*)?'
test_regex="^[[:space:]]*${cd_prefix}(${pkg_regex}|${vitest_regex})[[:space:]]*$"

grep -Eq "$test_regex" <<<"$command" || exit 0

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
new_command="$(printf '%q %q' "$script_dir/run-tests-filtered.sh" "$command")"

jq -n --argjson input "$input" --arg cmd "$new_command" '{
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    permissionDecision: "allow",
    permissionDecisionReason: "Tests: se filtra la salida para mostrar solo los bloques de error",
    updatedInput: ($input.tool_input | .command = $cmd)
  }
}'

exit 0
