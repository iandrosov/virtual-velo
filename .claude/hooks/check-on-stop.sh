#!/bin/sh
# Stop hook: run the quick checks once per stop. stop_hook_active is true when
# Claude is already continuing because of this hook, so the second stop goes through.
if [ "$(jq -r '.stop_hook_active')" = "true" ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR" || exit 0
if output=$(npm run check:quick 2>&1); then
  exit 0
fi

{
  echo "npm run check:quick failed. Fix it before finishing:"
  echo "$output" | tail -60
} >&2
exit 2
