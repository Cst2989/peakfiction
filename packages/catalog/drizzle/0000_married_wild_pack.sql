CREATE TYPE "public"."media" AS ENUM('anime', 'manga');--> statement-breakpoint
CREATE TABLE "data_source" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"licence" text NOT NULL,
	"licence_url" text NOT NULL,
	"attribution" text NOT NULL,
	"notes" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_run" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"version" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"seen" integer DEFAULT 0 NOT NULL,
	"skipped" integer DEFAULT 0 NOT NULL,
	"removed" integer DEFAULT 0 NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "title" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"media" "media" NOT NULL,
	"primary_source" text NOT NULL,
	"source_key" text NOT NULL,
	"source_url" text,
	"format" text NOT NULL,
	"title_main" text NOT NULL,
	"original_language" text,
	"status" text NOT NULL,
	"year" smallint,
	"season" text,
	"start_date" text,
	"end_date" text,
	"episodes" integer,
	"chapters" integer,
	"volumes" integer,
	"content_rating" text,
	"nsfw" boolean DEFAULT false NOT NULL,
	"synopsis" text,
	"synopsis_rights" text,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "title_credit" (
	"title_id" bigint NOT NULL,
	"source" text NOT NULL,
	"role" text NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "title_credit_title_id_source_role_position_pk" PRIMARY KEY("title_id","source","role","position")
);
--> statement-breakpoint
CREATE TABLE "title_external_id" (
	"title_id" bigint NOT NULL,
	"source" text NOT NULL,
	"site" text NOT NULL,
	"external_id" text NOT NULL,
	CONSTRAINT "title_external_id_title_id_site_external_id_pk" PRIMARY KEY("title_id","site","external_id")
);
--> statement-breakpoint
CREATE TABLE "title_name" (
	"title_id" bigint NOT NULL,
	"source" text NOT NULL,
	"position" integer NOT NULL,
	"text" text NOT NULL,
	"lang" text,
	"kind" text NOT NULL,
	CONSTRAINT "title_name_title_id_source_position_pk" PRIMARY KEY("title_id","source","position")
);
--> statement-breakpoint
CREATE TABLE "title_tag" (
	"title_id" bigint NOT NULL,
	"source" text NOT NULL,
	"tag" text NOT NULL,
	"is_genre" boolean DEFAULT false NOT NULL,
	CONSTRAINT "title_tag_title_id_source_tag_pk" PRIMARY KEY("title_id","source","tag")
);
--> statement-breakpoint
ALTER TABLE "import_run" ADD CONSTRAINT "import_run_source_data_source_id_fk" FOREIGN KEY ("source") REFERENCES "public"."data_source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title" ADD CONSTRAINT "title_primary_source_data_source_id_fk" FOREIGN KEY ("primary_source") REFERENCES "public"."data_source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_credit" ADD CONSTRAINT "title_credit_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_credit" ADD CONSTRAINT "title_credit_source_data_source_id_fk" FOREIGN KEY ("source") REFERENCES "public"."data_source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_external_id" ADD CONSTRAINT "title_external_id_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_external_id" ADD CONSTRAINT "title_external_id_source_data_source_id_fk" FOREIGN KEY ("source") REFERENCES "public"."data_source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_name" ADD CONSTRAINT "title_name_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_name" ADD CONSTRAINT "title_name_source_data_source_id_fk" FOREIGN KEY ("source") REFERENCES "public"."data_source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_tag" ADD CONSTRAINT "title_tag_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_tag" ADD CONSTRAINT "title_tag_source_data_source_id_fk" FOREIGN KEY ("source") REFERENCES "public"."data_source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "title_source_key" ON "title" USING btree ("primary_source","source_key");--> statement-breakpoint
CREATE INDEX "title_media_year" ON "title" USING btree ("media","year");--> statement-breakpoint
CREATE INDEX "title_external_lookup" ON "title_external_id" USING btree ("site","external_id");--> statement-breakpoint
CREATE INDEX "title_tag_tag" ON "title_tag" USING btree ("tag");