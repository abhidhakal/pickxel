#!/bin/sh
# Builds the store zips. manifest.json is the Chrome and Edge version; Firefox needs a few different keys.
set -e
cd "$(dirname "$0")"
files="background.js popup.html popup.css popup.js content-fallback.js tailwind.js fonts icons/icon.svg icons/icon16.png icons/icon32.png icons/icon128.png"
rm -f pickxel-chrome.zip pickxel-firefox.zip
zip -qr pickxel-chrome.zip manifest.json $files

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 - "$tmp/manifest.json" <<'PY'
import json, sys
m = json.load(open("manifest.json"))
m["background"] = {"scripts": [m["background"]["service_worker"]]}
m["browser_specific_settings"] = {"gecko": {
    "id": "pickxel@abhidhakal",
    "strict_min_version": "140.0",
    "data_collection_permissions": {"required": ["none"]},
}}
json.dump(m, open(sys.argv[1], "w"), indent=2)
PY
zip -qr pickxel-firefox.zip $files
zip -qj pickxel-firefox.zip "$tmp/manifest.json"
echo "Built pickxel-chrome.zip and pickxel-firefox.zip"
