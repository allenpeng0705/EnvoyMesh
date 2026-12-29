#!/usr/bin/env bash
# Download Node.js runtime binary into apps/tauri/src-tauri/resources/node-runtime/.
#
# Usage:
#   ./scripts/fetch-node-sidecar.sh           # auto: latest nodejs.org release >= OpenClaw minimum
#   ./scripts/fetch-node-sidecar.sh 22.19.0   # pin an exact version
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/apps/tauri/src-tauri/resources/node-runtime"
mkdir -p "$DEST"

# Reuse an already-staged sidecar to avoid re-downloading on every build
# (and to allow offline rebuilds). Override with FETCH_NODE_SIDECAR=1.
if [ -x "$DEST/node" ] && [ "${FETCH_NODE_SIDECAR:-0}" != "1" ]; then
  STAGED_VERSION="$("$DEST/node" --version 2>/dev/null || true)"
  STAGED_ARCH="$("$DEST/node" -p process.arch 2>/dev/null || true)"
  if [ "$STAGED_ARCH" = "$(node -p process.arch)" ] &&
    node "$ROOT/scripts/resolve-node-sidecar-version.mjs" --check "$STAGED_VERSION" 2>/dev/null; then
    echo "[fetch-node-sidecar] Reusing staged sidecar: $DEST/node ($STAGED_VERSION)"
    echo "[fetch-node-sidecar] Set FETCH_NODE_SIDECAR=1 to force a fresh download."
    exit 0
  fi
  echo "[fetch-node-sidecar] Staged sidecar ($STAGED_VERSION $STAGED_ARCH) is unusable — downloading a new one."
fi

if [ -n "${1:-}" ]; then
  VERSION="$1"
  echo "[fetch-node-sidecar] Using pinned Node version: $VERSION"
else
  echo "[fetch-node-sidecar] Resolving Node version from OpenClaw requirement + nodejs.org..."
  VERSION="$(node "$ROOT/scripts/resolve-node-sidecar-version.mjs")"
fi

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
# Match the host Node so the sidecar agrees with the installed native modules.
ARCH="$(node -p process.arch)"
case "$ARCH" in
  x64|arm64) ;;
  *) echo "Unsupported arch: $ARCH" >&2; exit 1 ;;
esac
case "$OS" in
  darwin) PLATFORM="darwin" ;;
  linux) PLATFORM="linux" ;;
  mingw*|msys*|cygwin*) PLATFORM="win" ;;
  *) echo "Unsupported OS: $OS" >&2; exit 1 ;;
esac

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

if [ "$PLATFORM" = "win" ]; then
  ARCHIVE="node-v${VERSION}-win-${ARCH}.zip"
  URL="https://nodejs.org/dist/v${VERSION}/${ARCHIVE}"
  echo "Fetching $URL"
  curl -fsSL "$URL" -o "$TMP/node.zip"
  unzip -q "$TMP/node.zip" -d "$TMP"
  install -m 755 "$TMP/node-v${VERSION}-win-${ARCH}/node.exe" "$DEST/node.exe"
  echo "Installed $DEST/node.exe ($("$DEST/node.exe" --version))"
  exit 0
fi

TARBALL="node-v${VERSION}-${PLATFORM}-${ARCH}.tar.gz"
URL="https://nodejs.org/dist/v${VERSION}/${TARBALL}"
echo "Fetching $URL"
curl -fsSL "$URL" -o "$TMP/node.tgz"
tar -xzf "$TMP/node.tgz" -C "$TMP"

install -m 755 "$TMP/node-v${VERSION}-${PLATFORM}-${ARCH}/bin/node" "$DEST/node"
echo "Installed $DEST/node ($("$DEST/node" --version))"
