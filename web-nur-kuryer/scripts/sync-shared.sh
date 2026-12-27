#!/bin/sh
# Copies the shared layer (data/cloud logic, UI kit, design system, PWA icons)
# from the sender site (web-nur-app) into the courier site, so both sites run
# the exact same business logic. Run from the project root after changing
# anything under web-nur-app/src/lib or web-nur-app/src/components/app:
#   sh web-nur-kuryer/scripts/sync-shared.sh
set -e
SRC=web-nur-app
DST=web-nur-kuryer

rm -rf "$DST/src/lib" "$DST/src/components/app"
cp -R "$SRC/src/lib" "$DST/src/lib"
cp -R "$SRC/src/components/app" "$DST/src/components/app"
cp "$SRC/src/index.css" "$DST/src/index.css"
cp "$SRC/src/App.css" "$DST/src/App.css"
cp "$SRC/tailwind.config.ts" "$DST/tailwind.config.ts"
cp "$SRC/src/pages/NotFound.tsx" "$DST/src/pages/NotFound.tsx"
for f in icon.png favicon.png apple-touch-icon.png icon-192.png icon-512.png; do
  [ -f "$SRC/public/$f" ] && cp "$SRC/public/$f" "$DST/public/$f"
done
echo "shared layer synced into $DST"
