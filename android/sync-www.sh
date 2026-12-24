#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/android/app/src/main/assets/www"
rm -rf "$DEST"
mkdir -p "$DEST/css" "$DEST/js" "$DEST/games"
cp "$ROOT/index.html" "$ROOT/manifest.json" "$ROOT/sw.js" "$ROOT/icon-192.png" "$ROOT/icon-512.png" "$DEST/"
cp "$ROOT/css/"* "$DEST/css/"
cp "$ROOT/js/"* "$DEST/js/"
cp "$ROOT/games/"* "$DEST/games/"
echo "Synced web floor into $DEST"
