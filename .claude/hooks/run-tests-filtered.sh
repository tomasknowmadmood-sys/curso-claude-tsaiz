#!/usr/bin/env bash
# Ejecuta el comando de tests recibido (primer argumento), guarda la salida
# completa en un fichero y solo imprime los bloques de error + resumen.
# Conserva el exit code original del comando de tests.
# Lo invoca el hook PreToolUse filter-test-output.sh; no está pensado para uso directo.

cmd="$1"
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
log_file="${TMPDIR:-/tmp}/claude-test-output.log"

bash -c "$cmd" >"$log_file" 2>&1
exit_code=$?

node "$script_dir/filter-test-output.js" "$log_file" "$exit_code"

exit "$exit_code"
