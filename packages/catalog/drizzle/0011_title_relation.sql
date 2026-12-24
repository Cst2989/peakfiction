CREATE TABLE "title_relation" (
	"title_id" bigint NOT NULL,
	"related_id" bigint NOT NULL,
	"kind" text NOT NULL,
	CONSTRAINT "title_relation_title_id_related_id_pk" PRIMARY KEY("title_id","related_id")
);
--> statement-breakpoint
ALTER TABLE "title_relation" ADD CONSTRAINT "title_relation_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_relation" ADD CONSTRAINT "title_relation_related_id_title_id_fk" FOREIGN KEY ("related_id") REFERENCES "public"."title"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Shut to Supabase's web API, like every other table (see 0004).
ALTER TABLE "title_relation" ENABLE ROW LEVEL SECURITY;
