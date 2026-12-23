-- Anime came in with every tag marked as not a genre, so title pages showed none.
-- Mark the broad ones. The same list lives in src/import/aod-parse.ts for future loads.
UPDATE "title_tag" tt SET "is_genre" = true
FROM "title" t
WHERE t.id = tt.title_id AND t.media = 'anime' AND tt.is_genre = false
  AND tt.tag IN ('action', 'adventure', 'comedy', 'drama', 'ecchi', 'fantasy', 'historical', 'horror', 'martial arts', 'mecha', 'music', 'mystery', 'psychological', 'romance', 'sci-fi', 'slice of life', 'sports', 'supernatural', 'thriller', 'tragedy');
