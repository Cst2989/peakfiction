ALTER TABLE "entry" ADD COLUMN "feed_rank" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "entry" ADD COLUMN "feed_hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Existing entries get the rank a save would give them now. The hour values mirror FEED_WEIGHTS in packages/server/src/feed.ts.
UPDATE "entry" SET "feed_rank" = (extract(epoch from least("updated_at", "indexed_at")) * 1000)::bigint + 3600000 * (
  (CASE "status" WHEN 'completed' THEN 4 WHEN 'dropped' THEN 1 WHEN 'onHold' THEN -1 WHEN 'planned' THEN -2 ELSE (CASE WHEN "progress" <= 1 THEN 1 ELSE 0 END) END)
  + (CASE WHEN nullif(btrim("review"), '') IS NOT NULL THEN 12 WHEN "score" IS NOT NULL THEN 6 ELSE 0 END));--> statement-breakpoint
-- More than ten entries from one person inside one minute is an import: three of them stay in the feed.
UPDATE "entry" e SET "feed_hidden" = true FROM (
  SELECT did, rkey,
         row_number() OVER (PARTITION BY did, date_trunc('minute', updated_at) ORDER BY updated_at DESC, rkey DESC) AS n,
         count(*) OVER (PARTITION BY did, date_trunc('minute', updated_at)) AS burst
  FROM "entry") r
WHERE e.did = r.did AND e.rkey = r.rkey AND r.burst > 10 AND r.n > 3;--> statement-breakpoint
-- Keys are compared byte by byte ("C"), so the database and the server agree on the order of two entries with the same rank.
CREATE INDEX "entry_feed" ON "entry" USING btree ("feed_rank","did" COLLATE "C","rkey" COLLATE "C") WHERE not feed_hidden;--> statement-breakpoint
CREATE INDEX "entry_did_feed" ON "entry" USING btree ("did","feed_rank","rkey" COLLATE "C") WHERE not feed_hidden;--> statement-breakpoint
CREATE TABLE "follow" (
	"did" text NOT NULL,
	"subject" text NOT NULL,
	CONSTRAINT "follow_did_subject_pk" PRIMARY KEY("did","subject")
);
--> statement-breakpoint
CREATE TABLE "follow_sync" (
	"did" text PRIMARY KEY NOT NULL,
	"synced_at" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
-- Shut to Supabase's web API, like every other table (see 0004).
ALTER TABLE "follow" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "follow_sync" ENABLE ROW LEVEL SECURITY;
