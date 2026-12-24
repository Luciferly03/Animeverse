#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

rm -rf dist
mkdir -p dist

# Publish only the files required by the public static website.
# Keep SQL migrations, tests, internal docs, Wrangler config, and source-only
# Worker/companion files out of the Pages artifact.
cp index.html legal.html canonical.js auth.js app.js sync.js profile.js profile-showcase.js friends.js chat.js styles.css profile-showcase.css sw-update.js sw-update.css \
  manifest.json manifest.webmanifest robots.txt sitemap.xml sw.js _headers dist/
cp -a assets icons dist/

test -s dist/index.html
test -s dist/_headers
test -s dist/app.js
test -s dist/styles.css

if find dist -type f -name '*.sql' -print -quit | grep -q . ||
   find dist -type f -name '*.toml' -print -quit | grep -q . ||
   find dist -type f -name '.env*' -print -quit | grep -q .; then
  echo "Unexpected private or development file found in Pages output."
  exit 1
fi

echo "Cloudflare Pages output prepared in dist/."
