#!/usr/bin/env bash
set -euo pipefail

artifact=$(realpath "$1")
smoke_dir=$(mktemp -d)
app_pid=''
cleanup() {
  if [[ -n "$app_pid" ]]; then
    kill -KILL -- "-$app_pid" 2>/dev/null || kill -KILL "$app_pid" 2>/dev/null || true
    wait "$app_pid" 2>/dev/null || true
  fi
  rm -rf "$smoke_dir"
}
trap cleanup EXIT

export XDG_CONFIG_HOME="$smoke_dir/config"
export XDG_CACHE_HOME="$smoke_dir/cache"
export DBUS_SESSION_BUS_ADDRESS="unix:path=$smoke_dir/no-session-bus"

if [[ "$artifact" == *.AppImage ]]; then
  # Test the AppImage's packaged launcher on runners without FUSE.
  (cd "$smoke_dir" && "$artifact" --appimage-extract >/dev/null)
  export APPIMAGE="$artifact"
  export APPDIR="$smoke_dir/squashfs-root"
  artifact="$APPDIR/AppRun"
fi

# Load the modules shipped inside this artifact with its own Electron runtime.
ELECTRON_RUN_AS_NODE=1 timeout 30s "$artifact" - <<'JS'
const assert = require('node:assert/strict')
const { createRequire } = require('node:module')
const { dirname, join } = require('node:path')
const requireApp = createRequire(join(dirname(process.execPath), 'resources', 'app.asar', 'package.json'))

const Database = requireApp('better-sqlite3')
const db = new Database(':memory:')
assert.equal(db.prepare('SELECT 1 AS value').get().value, 1)
db.close()

const { SerialPort } = requireApp('serialport')
assert.equal(typeof SerialPort, 'function')

const terminal = requireApp('node-pty').spawn('/bin/sh', ['-c', 'printf TERNIX_PTY_OK'], {
  cols: 80,
  rows: 24
})
process.exitCode = 1
let output = ''
terminal.onData(data => { output += data })
terminal.onExit(({ exitCode }) => {
  assert.equal(exitCode, 0)
  assert.match(output, /TERNIX_PTY_OK/)
  process.exitCode = 0
  console.log('Packaged SQLite, serial, and PTY loaded successfully')
})
JS

setsid "$artifact" --no-sandbox --disable-gpu --user-data-dir="$smoke_dir/profile" >"$smoke_dir/launch.log" 2>&1 &
app_pid=$!

if ! timeout 30s xdotool search --sync --onlyvisible --name '^Ternix$' >/dev/null; then
  cat "$smoke_dir/launch.log" >&2
  echo 'Ternix did not open a window' >&2
  exit 1
fi
echo 'Ternix opened a window'
