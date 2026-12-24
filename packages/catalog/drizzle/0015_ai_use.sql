CREATE TABLE "ai_use" (
	"did" text NOT NULL,
	"day" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ai_use_did_day_pk" PRIMARY KEY("did","day")
);
--> statement-breakpoint
ALTER TABLE "ai_use" ENABLE ROW LEVEL SECURITY;
