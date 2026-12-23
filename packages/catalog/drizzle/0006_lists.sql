CREATE TABLE "list" (
	"did" text NOT NULL,
	"rkey" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"cid" text,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "list_did_rkey_pk" PRIMARY KEY("did","rkey")
);
--> statement-breakpoint
CREATE TABLE "list_item" (
	"did" text NOT NULL,
	"rkey" text NOT NULL,
	"position" integer NOT NULL,
	"title_id" bigint NOT NULL,
	"note" text,
	CONSTRAINT "list_item_did_rkey_position_pk" PRIMARY KEY("did","rkey","position")
);
--> statement-breakpoint
ALTER TABLE "list_item" ADD CONSTRAINT "list_item_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "list_did_updated" ON "list" USING btree ("did","updated_at");--> statement-breakpoint
CREATE INDEX "list_item_title" ON "list_item" USING btree ("title_id");--> statement-breakpoint
-- New tables are shut to Supabase's web API, like every other table (see 0004).
ALTER TABLE "list" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "list_item" ENABLE ROW LEVEL SECURITY;
