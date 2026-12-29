#!/bin/bash
# Get a GitHub Release ready from the installers in release/.
#
# Checks that the Mac .dmg, Windows .exe and envoygo-android.apk are present,
# refreshes latest.json, and lists the files to upload.
#
#   scripts/release.sh                 use the tag EnvoyMesh-<version with dashes>
#   scripts/release.sh <tag>           use another GitHub Release tag
#   scripts/release.sh --upload        also upload the files to that Release
#   scripts/release.sh --notes "..."   set the release notes shown in the app
#   scripts/release.sh --dir <folder>  use another folder instead of release/
#   scripts/release.sh --allow-missing continue without every installer
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
for arg in "$@"; do
  if [ "$arg" = "-h" ] || [ "$arg" = "--help" ]; then
    sed -n '2,12p' "$SCRIPT_DIR/release.sh" | sed 's/^# \{0,1\}//'
    exit 0
  fi
done
exec node "$SCRIPT_DIR/prepare-desktop-update.mjs" --release "$@"
