#!/usr/bin/env bash
# PreToolUse hook: asks the user for confirmation before running the database
# seed script (npm run db:init / node scripts/init-db.js), because it deletes
# the SQLite file and recreates it, losing all current data (users included).

set -euo pipefail

input="$(cat)"

[[ "$(jq -r '.tool_name // empty' <<<"$input")" == "Bash" ]] || exit 0

command="$(jq -r '.tool_input.command // empty' <<<"$input")"

# npm run db:init, npm run-script db:init, yarn/pnpm/bun [run] db:init, node scripts/init-db.js
seed_regex='((npm|pnpm|yarn|bun)[[:space:]]+(run(-script)?[[:space:]]+)?db:init|init-db\.js)'

if grep -Eq "$seed_regex" <<<"$command"; then
  jq -n --arg cmd "$command" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "ask",
      permissionDecisionReason: ("Vas a ejecutar el script de seed (" + $cmd + "): borra la base de datos y la recrea con los datos de ejemplo, eliminando también los usuarios registrados. ¿Continuar?")
    }
  }'
fi

exit 0
