#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

rm -rf dist
mkdir -p dist

# Publish only the files required by the public static website.
# Keep SQL migrations, tests, internal docs, Wrangler config, and source-only
# Worker/companion files out of the Pages artifact.
cp index.html legal.html canonical.js auth.js manga-bridge.js app.js library-ux.js library-ux.css avatar-studio.js sync.js profile.js profile-showcase.js friends.js chat.js custom-lists.js motion.js error-reporting.js phase1-polish.js styles.css custom-lists.css profile-showcase.css sw-update.js sw-update.css phase1-editorial.css \
  manifest.json manifest.webmanifest robots.txt sitemap.xml llms.txt sw.js _headers dist/

# Cloudflare Pages serves this file for unknown paths when it is at the output root.
cp 404.html dist/404.html

# Minify every shipped JavaScript module and stylesheet without changing source files.
npx --yes esbuild@0.25.0 app.js --outfile=dist/app.js --minify --target=es2020
for asset in canonical.js auth.js manga-bridge.js library-ux.js avatar-studio.js sync.js profile.js profile-showcase.js friends.js chat.js custom-lists.js motion.js sw-update.js error-reporting.js phase1-polish.js; do
  npx --yes esbuild@0.25.0 "$asset" --outfile="dist/$asset" --minify --target=es2020
done
npx --yes esbuild@0.25.0 library-ux.css --outfile=dist/library-ux.css --minify
npx --yes esbuild@0.25.0 styles.css --outfile=dist/styles.css --minify
npx --yes esbuild@0.25.0 phase1-editorial.css --outfile=dist/phase1-editorial.css --minify
for asset in canonical.js auth.js manga-bridge.js app.js avatar-studio.js sync.js profile.js profile-showcase.js friends.js chat.js custom-lists.js motion.js sw-update.js error-reporting.js phase1-polish.js; do
  test "$(wc -c < "dist/$asset")" -lt "$(wc -c < "$asset")"
done
test "$(wc -c < dist/library-ux.css)" -lt "$(wc -c < library-ux.css)"
test "$(wc -c < dist/styles.css)" -lt "$(wc -c < styles.css)"
test "$(wc -c < dist/phase1-editorial.css)" -lt "$(wc -c < phase1-editorial.css)"
cp -a assets icons functions dist/

test -s dist/index.html
test -s dist/404.html
test -s dist/_headers
test -s dist/functions/_middleware.js
test -s dist/app.js
test -s dist/library-ux.js
test -s dist/library-ux.css
test -s dist/avatar-studio.js
test -s dist/error-reporting.js
test -s dist/phase1-polish.js
test -s dist/styles.css
test -s dist/phase1-editorial.css
test -s dist/motion.js

if find dist -type f -name '*.sql' -print -quit | grep -q . ||
   find dist -type f -name '*.toml' -print -quit | grep -q . ||
   find dist -type f -name '.env*' -print -quit | grep -q .; then
  echo "Unexpected private or development file found in Pages output."
  exit 1
fi

echo "Cloudflare Pages output prepared in dist/."
