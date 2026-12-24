CREATE TABLE "tag_stat" (
	"tag" text PRIMARY KEY NOT NULL,
	"anime" integer DEFAULT 0 NOT NULL,
	"manga" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
-- The same statement runs at the end of import:ratings.
INSERT INTO "tag_stat" ("tag", "anime", "manga")
SELECT lower(g.tag), count(*) FILTER (WHERE g.source = 'aod'), count(*) FILTER (WHERE g.source <> 'aod') FROM "title_tag" g GROUP BY 1
ON CONFLICT ("tag") DO UPDATE SET "anime" = excluded."anime", "manga" = excluded."manga";--> statement-breakpoint
-- Shut to Supabase's web API, like every other table (see 0004).
ALTER TABLE "tag_stat" ENABLE ROW LEVEL SECURITY;
