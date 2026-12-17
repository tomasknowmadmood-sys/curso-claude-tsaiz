#!/usr/bin/env bash
# PreToolUse hook: blocks any access to environment files (.env, .env.local,
# .env.development, env.production...). Template files such as .env.example,
# .env.sample, .env.template or .env.dist are still allowed.
#
# Exit code 2 blocks the tool call and sends stderr back to Claude.

set -euo pipefail

input="$(cat)"

tool_name="$(jq -r '.tool_name // empty' <<<"$input")"

# Safe template suffixes that may be read freely
allowed_suffix_regex='\.(example|sample|template|dist)$'

# Basename of an env file: .env, .env.xxx, env.xxx
env_basename_regex='^(\.env(\..+)?|env\..+)$'

block() {
  echo "Bloqueado por hook: no está permitido acceder a archivos de entorno ($1)." >&2
  exit 2
}

is_env_path() {
  local path="$1"
  local name
  name="$(basename -- "$path")"
  [[ "$name" =~ $env_basename_regex ]] && ! [[ "$name" =~ $allowed_suffix_regex ]]
}

case "$tool_name" in
  Read|Edit|MultiEdit|Write|NotebookEdit)
    path="$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' <<<"$input")"
    if [[ -n "$path" ]] && is_env_path "$path"; then
      block "$path"
    fi
    ;;

  Grep|Glob)
    for field in path glob pattern; do
      value="$(jq -r ".tool_input.$field // empty" <<<"$input")"
      [[ -z "$value" ]] && continue
      # Grep's "pattern" is a regex on file contents: only check path-like fields
      [[ "$tool_name" == "Grep" && "$field" == "pattern" ]] && continue
      if is_env_path "$value" || [[ "$value" =~ (^|/)\.?env[.*] ]] && ! [[ "$value" =~ $allowed_suffix_regex ]]; then
        block "$value"
      fi
    done
    ;;

  Bash)
    command="$(jq -r '.tool_input.command // empty' <<<"$input")"
    # Drop allowed template files before checking
    cleaned="$(sed -E 's/\.?env\.(example|sample|template|dist)([^A-Za-z0-9_.-]|$)/\2/g' <<<"$command")"
    # Match .env / .env.xxx / env.xxx as a standalone path token
    # (preceded by start, space, slash, quote, = or <), so process.env.X is ignored
    if grep -Eq "(^|[[:space:]/\"'=<])(\.env(\.[A-Za-z0-9_*-]+)*|env\.[A-Za-z0-9_*-]+)([^A-Za-z0-9_.-]|$)" <<<"$cleaned"; then
      block "comando: $command"
    fi
    ;;
esac

exit 0
