#!/usr/bin/env bash
# The daily catalog refresh: downloads the latest open data and loads what changed.
# New chapter counts and anime that started airing become news on Home ("For you").
# Needs DATABASE_URL. Run by .github/workflows/daily-catalog.yml; also fine to run by hand.
set -euo pipefail
cd "$(dirname "$0")/.."

work="${CATALOG_WORK_DIR:-data/dumps}"
mkdir -p "$work/mangabaka" "$work/aod"

# Manga: MangaBaka publishes one file a day. The manifest names it and gives its checksum.
manifest="$(curl -fsSL https://api.mangabaka.org/v2/database/manifest.json)"
zip_name="$(node -e 'const m=JSON.parse(process.argv[1]);console.log(m.days[0].files.find(f=>f.format==="zip").file)' "$manifest")"
zip_sum="$(node -e 'const m=JSON.parse(process.argv[1]);console.log(m.days[0].files.find(f=>f.format==="zip").sha256)' "$manifest")"
case "$zip_name" in series.v2.[0-9-]*.zip) ;; *) echo "unexpected file name in the manifest: $zip_name" >&2; exit 1 ;; esac
curl -fsSL -o "$work/mangabaka/series.zip" "https://api.mangabaka.org/v2/database/$zip_name"
echo "$zip_sum  $work/mangabaka/series.zip" | shasum -a 256 -c -
unzip -o -q "$work/mangabaka/series.zip" series.sqlite -d "$work/mangabaka"

# Anime: one file, always the latest.
curl -fsSL -o "$work/aod/anime-offline-database.jsonl" https://github.com/cedya77/anime-offline-database/releases/download/latest/anime-offline-database.jsonl

# Three days back, so a run that failed for a day or two is caught up by the next one.
since="$(node -e 'console.log(new Date(Date.now()-3*86400000).toISOString().slice(0,10))')"
cd packages/catalog
npx tsx src/import/mangabaka.ts "../../$work/mangabaka/series.sqlite" "--since=$since"
npx tsx src/import/aod.ts "../../$work/aod/anime-offline-database.jsonl"
# News older than two months is of no use to anyone.
npx tsx src/refresh-tags.ts
npx tsx src/prune-news.ts
