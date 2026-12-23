#!/usr/bin/env bash
# Usage: smoke-mac.sh <path to Ternix.app>
set -euo pipefail

app=$1
binary="$app/Contents/MacOS/Ternix"
script_dir=$(cd "$(dirname "$0")" && pwd)
smoke_dir=$(mktemp -d)
app_pid=''
trap '[ -z "$app_pid" ] || kill -KILL "$app_pid" 2>/dev/null || true; rm -rf "$smoke_dir"' EXIT

codesign --verify --deep --strict "$app"

SMOKE_RESULT="$smoke_dir/native" ELECTRON_RUN_AS_NODE=1 "$binary" "$script_dir/smoke-native.cjs"
grep -q TERNIX_SMOKE_OK "$smoke_dir/native"

"$binary" --user-data-dir="$smoke_dir/profile" --remote-debugging-port=9333 >"$smoke_dir/launch.log" 2>&1 &
app_pid=$!
# The window is created only after the database and vault are ready.
for _ in $(seq 30); do
  if curl -fs http://127.0.0.1:9333/json/list | grep -q '"title": "Ternix"'; then
    echo 'Ternix opened a window'
    exit 0
  fi
  sleep 1
done
cat "$smoke_dir/launch.log" >&2
echo 'Ternix did not open a window' >&2
exit 1
