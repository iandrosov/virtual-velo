#!/bin/sh
# PreToolUse hook: block edits to .env, which holds local secrets.
path=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty')
if [ "$(basename "$path")" = ".env" ]; then
  echo "Editing .env is blocked: it holds local secrets. Ask the user to change it." >&2
  exit 2
fi
exit 0
