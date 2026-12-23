CREATE TABLE "title_rating" (
	"title_id" bigint NOT NULL,
	"site" text NOT NULL,
	"score" real NOT NULL,
	"votes" integer,
	CONSTRAINT "title_rating_title_id_site_pk" PRIMARY KEY("title_id","site")
);
--> statement-breakpoint
ALTER TABLE "title_rating" ADD CONSTRAINT "title_rating_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Shut to Supabase's web API, like every other table (see 0004).
ALTER TABLE "title_rating" ENABLE ROW LEVEL SECURITY;
