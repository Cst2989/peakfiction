ALTER TABLE "title" ADD COLUMN "popularity" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- The same two statements run at the end of import:ratings.
UPDATE "title" t SET "popularity" = coalesce((SELECT r.votes FROM "title_rating" r WHERE r.title_id = t.id AND r.site = 'combined'), 0) WHERE t.media = 'manga';--> statement-breakpoint
UPDATE "title" t SET "popularity" = (SELECT CASE WHEN count(*) >= 9 AND t.status IN ('finished', 'ongoing') THEN 2000 WHEN count(*) >= 6 THEN 1000 ELSE 0 END FROM "title_external_id" x WHERE x.title_id = t.id) + coalesce((SELECT round(r.score * 10)::int FROM "title_rating" r WHERE r.title_id = t.id AND r.site = 'combined'), 0) WHERE t.media = 'anime';--> statement-breakpoint
CREATE INDEX "title_media_popularity" ON "title" USING btree ("media","popularity");--> statement-breakpoint
CREATE INDEX "title_credit_name" ON "title_credit" USING btree (lower("name"));--> statement-breakpoint
-- The two dumps write the same tag in different cases ("Comedy", "comedy").
CREATE INDEX "title_tag_lower" ON "title_tag" USING btree (lower("tag"));
