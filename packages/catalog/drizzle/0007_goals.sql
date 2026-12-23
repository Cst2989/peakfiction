CREATE TABLE "goal" (
	"did" text NOT NULL,
	"year" integer NOT NULL,
	"anime" integer,
	"manga" integer,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"cid" text,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_did_year_pk" PRIMARY KEY("did","year")
);
--> statement-breakpoint
CREATE INDEX "goal_year" ON "goal" USING btree ("year");--> statement-breakpoint
-- Shut to Supabase's web API, like every other table (see 0004).
ALTER TABLE "goal" ENABLE ROW LEVEL SECURITY;
