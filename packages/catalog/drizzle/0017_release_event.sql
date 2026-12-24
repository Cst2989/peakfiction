CREATE TABLE "release_event" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"title_id" bigint NOT NULL,
	"kind" text NOT NULL,
	"from_count" integer,
	"to_count" integer,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "release_event" ADD CONSTRAINT "release_event_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "release_event_title_at" ON "release_event" USING btree ("title_id","at");
--> statement-breakpoint
CREATE INDEX "release_event_at" ON "release_event" USING btree ("at");
--> statement-breakpoint
ALTER TABLE "release_event" ENABLE ROW LEVEL SECURITY;
