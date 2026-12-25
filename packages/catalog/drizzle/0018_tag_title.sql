CREATE TABLE "tag_title" (
	"media" "media" NOT NULL,
	"tag" text NOT NULL,
	"popularity" integer NOT NULL,
	"title_id" bigint NOT NULL,
	"finished" boolean NOT NULL
);
--> statement-breakpoint
-- The same fill runs after every import (see refreshTagTitles).
INSERT INTO "tag_title" ("media", "tag", "popularity", "title_id", "finished")
SELECT DISTINCT t.media, lower(g.tag), t.popularity, t.id, t.status IN ('finished', 'completed')
FROM "title_tag" g JOIN "title" t ON t.id = g.title_id
WHERE NOT t.nsfw AND t.removed_at IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "tag_title_walk" ON "tag_title" USING btree ("media","tag","popularity" DESC,"title_id");
--> statement-breakpoint
-- Shut to Supabase's web API, like every other table (see 0004).
ALTER TABLE "tag_title" ENABLE ROW LEVEL SECURITY;
