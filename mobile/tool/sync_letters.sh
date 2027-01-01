#!/bin/sh
# Copies the letters course and its sounds from the website into the app.
# Run it after islamcenter/tajweed/ or static/audio/letters/ changes.
set -e
cd "$(dirname "$0")/.."
curl -sf "${1:-https://namets-web.muhammad-iliyasu2348.workers.dev}/api/v1/islam/tajweed/letters" -o assets/letters.json.part
mv assets/letters.json.part assets/letters.json
cp ../static/audio/letters/*.mp3 assets/letters/
