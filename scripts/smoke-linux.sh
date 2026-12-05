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

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

# Load the modules shipped inside this artifact with its own Electron runtime.
ELECTRON_RUN_AS_NODE=1 timeout 30s "$artifact" "$script_dir/smoke-native.cjs"

setsid "$artifact" --no-sandbox --disable-gpu --user-data-dir="$smoke_dir/profile" >"$smoke_dir/launch.log" 2>&1 &
app_pid=$!

if ! timeout 30s xdotool search --sync --onlyvisible --name '^Ternix$' >/dev/null; then
  cat "$smoke_dir/launch.log" >&2
  echo 'Ternix did not open a window' >&2
  exit 1
fi
echo 'Ternix opened a window'
