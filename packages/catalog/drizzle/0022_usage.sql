CREATE TABLE "usage_count" (
	"day" date NOT NULL,
	"event" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "usage_count_day_event_detail_pk" PRIMARY KEY("day","event","detail")
);
--> statement-breakpoint
ALTER TABLE "usage_count" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "actor" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
UPDATE "actor" a SET "created_at" = f.first FROM (SELECT "did", min("indexed_at") AS first FROM "entry" GROUP BY "did") f WHERE f."did" = a."did" AND f.first < a."created_at";
