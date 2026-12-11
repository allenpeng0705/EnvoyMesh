#!/usr/bin/env bash
# Print living guidebook HTML → PDF (Chromium headless).
# Requires: chromium or Google Chrome on PATH / Applications.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

CHROME="${CHROME:-}"
if [[ -z "$CHROME" ]]; then
  if command -v chromium >/dev/null 2>&1; then
    CHROME="$(command -v chromium)"
  elif [[ -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ]]; then
    CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  elif command -v google-chrome >/dev/null 2>&1; then
    CHROME="$(command -v google-chrome)"
  else
    echo "error: chromium/Chrome not found (set CHROME=...)" >&2
    exit 1
  fi
fi

print_one() {
  local html="$1" pdf="$2"
  if [[ ! -f "$html" ]]; then
    echo "error: missing $html — run generate-guidebook-html.js first" >&2
    exit 1
  fi
  "$CHROME" --headless --disable-gpu --no-pdf-header-footer \
    --print-to-pdf="$pdf" "file://${ROOT}/${html}"
  cp "$pdf" "$(basename "$pdf")"
  echo "Wrote $pdf and $(basename "$pdf")"
}

print_one sites/EnvoyMesh_GuideBook.html sites/EnvoyMesh_GuideBook.pdf
print_one sites/EnvoyMesh_GuideBook.zh-CN.html sites/EnvoyMesh_GuideBook.zh-CN.pdf
