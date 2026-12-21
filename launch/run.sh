#!/bin/bash
# Christmas V3 launch, run by .github/workflows/launch.yml. Safe to run twice: it does nothing once /v1/ exists.
set -e
cd "$(dirname "$0")/.."
if [ -f v1/index.html ]; then echo "already launched"; exit 0; fi
if [ "$FORCE" != "1" ] && [ "$(date -u +%Y-%m-%d)" != "2026-12-25" ] && [ "$(date -u +%Y-%m-%d)" \< "2026-12-25" ]; then echo "not launch day"; exit 0; fi
V=$(cat version.txt | tr -d '\n'); N=$(echo "$V" | sed -E 's/^v36\.([0-9]+)-.*/\1/'); NEW="v36.$((N+1))-20261225"
python3 launch/gen_shop_pages.py . 2026-12-25 || echo "shop pages skipped"
python3 launch/launch.py . "$NEW" 2026-12-25
rm -rf how-to-preview launch-preview
sed -i '/^Disallow: \/launch-preview\//d;/^Disallow: \/how-to-preview\//d' robots.txt
grep -q 'name="ctt-build" content="'"$NEW"'"' index.html
grep -q 'LIVE = true' v3-skin.js
test -f v1/index.html
echo "launched $NEW"
