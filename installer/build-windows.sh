#!/usr/bin/env bash
# Cross-compile the Fire Control Windows installer from Linux, or build
# natively when this script is run under Git Bash / MSYS with the same tools.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
INSTALLER="$ROOT/installer"
STAGING="$INSTALLER/staging"
OUT="$INSTALLER/out"
LAUNCHER_DIR="$INSTALLER/launcher"
ICON="$ROOT/public/firecontrol.ico"
VERSION="10.2.0"

need() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required tool: $1" >&2
    exit 1
  fi
}

need npm
need makensis
need python3

if [[ ! -f "$ICON" ]]; then
  echo "Missing icon: $ICON" >&2
  exit 1
fi

echo "==> Building Vite production station"
cd "$ROOT"
if [[ ! -d node_modules ]]; then
  npm install
fi
npm run build

if [[ ! -f "$ROOT/dist/index.html" ]]; then
  echo "Vite build did not produce dist/index.html" >&2
  exit 1
fi

echo "==> Staging installer payload"
rm -rf "$STAGING"
mkdir -p "$STAGING/web" "$OUT"
cp -a "$ROOT/dist/." "$STAGING/web/"
cp "$ICON" "$STAGING/firecontrol.ico"
cp "$ICON" "$LAUNCHER_DIR/firecontrol.ico"

DESKTOP_EXE="${FIRECONTROL_DESKTOP_EXE:-}"
DESKTOP_DIR="${FIRECONTROL_DESKTOP_DIR:-}"

find_desktop() {
  local candidates=(
    "$ROOT/desktop/FireControl.exe"
    "$ROOT/desktop/dist/FireControl.exe"
    "$ROOT/release/win-unpacked/FireControl.exe"
    "$ROOT/release/FireControl.exe"
    "$ROOT/out/FireControl-win32-x64/FireControl.exe"
    "$ROOT/dist-desktop/FireControl.exe"
    "$ROOT/dist-electron/win-unpacked/FireControl.exe"
  )
  local c
  for c in "${candidates[@]}"; do
    if [[ -f "$c" ]]; then
      echo "$c"
      return 0
    fi
  done
  return 1
}

find_desktop_dir() {
  local candidates=(
    "$ROOT/release/win-unpacked"
    "$ROOT/dist-electron/win-unpacked"
    "$ROOT/out/FireControl-win32-x64"
    "$ROOT/desktop/win-unpacked"
  )
  local c
  for c in "${candidates[@]}"; do
    if [[ -f "$c/FireControl.exe" ]]; then
      echo "$c"
      return 0
    fi
  done
  return 1
}

USED_DESKTOP=0
if [[ -z "$DESKTOP_DIR" ]]; then
  DESKTOP_DIR="$(find_desktop_dir || true)"
fi
if [[ -z "$DESKTOP_EXE" ]]; then
  DESKTOP_EXE="$(find_desktop || true)"
fi

if [[ -n "$DESKTOP_DIR" && -d "$DESKTOP_DIR" ]]; then
  echo "==> Packaging desktop shell from $DESKTOP_DIR"
  cp -a "$DESKTOP_DIR/." "$STAGING/"
  USED_DESKTOP=1
elif [[ -n "$DESKTOP_EXE" && -f "$DESKTOP_EXE" ]]; then
  echo "==> Packaging desktop launcher $DESKTOP_EXE"
  cp "$DESKTOP_EXE" "$STAGING/FireControl.exe"
  USED_DESKTOP=1
else
  echo "==> No desktop shell found; compiling launcher stub"
  WINDRES=""
  CC=""
  if command -v x86_64-w64-mingw32-windres >/dev/null 2>&1; then
    WINDRES="x86_64-w64-mingw32-windres"
  elif command -v windres >/dev/null 2>&1; then
    WINDRES="windres"
  fi
  if command -v x86_64-w64-mingw32-gcc >/dev/null 2>&1; then
    CC="x86_64-w64-mingw32-gcc"
  elif command -v gcc >/dev/null 2>&1 && gcc -dumpmachine | grep -qi mingw; then
    CC="gcc"
  fi
  if [[ -z "$CC" || -z "$WINDRES" ]]; then
    echo "Need MinGW-w64 (x86_64-w64-mingw32-gcc and windres) to build the launcher stub." >&2
    exit 1
  fi
  "$WINDRES" -I "$LAUNCHER_DIR" "$LAUNCHER_DIR/firecontrol.rc" -O coff -o "$LAUNCHER_DIR/firecontrol.res"
  "$CC" -O2 -s -municode -mwindows -static \
    -o "$STAGING/FireControl.exe" \
    "$LAUNCHER_DIR/firecontrol.c" "$LAUNCHER_DIR/firecontrol.res" \
    -lws2_32 -lshell32 -luser32 -lole32
fi

if [[ ! -f "$STAGING/FireControl.exe" ]]; then
  echo "Staging is missing FireControl.exe" >&2
  exit 1
fi

# Record what was packaged so the installer notes stay accurate.
python3 - "$OUT/payload.txt" "$USED_DESKTOP" "$VERSION" <<'PY'
import sys
path, used, version = sys.argv[1], sys.argv[2], sys.argv[3]
kind = "desktop shell" if used == "1" else "launcher stub (serves the station on port 1212)"
with open(path, "w", encoding="utf-8") as fh:
    fh.write(f"Fire Control {version}\n")
    fh.write(f"Launcher: {kind}\n")
    fh.write("Station: Vite production build in web\\\n")
PY

echo "==> Compiling NSIS installer"
mkdir -p "$OUT"
# NSIS resolves File paths relative to the script directory.
(
  cd "$INSTALLER"
  makensis -V3 firecontrol.nsi
)

SETUP="$OUT/FireControl-${VERSION}-Setup.exe"
if [[ ! -f "$SETUP" ]]; then
  echo "NSIS did not produce $SETUP" >&2
  exit 1
fi

echo "==> Built $SETUP"
file "$SETUP" || true
ls -l "$SETUP"
