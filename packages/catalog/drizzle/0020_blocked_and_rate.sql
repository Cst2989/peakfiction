CREATE TABLE "blocked" (
	"did" text PRIMARY KEY NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "blocked" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "rate_hit" (
	"key" text NOT NULL,
	"slot" bigint NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_hit_key_slot_pk" PRIMARY KEY("key","slot")
);
--> statement-breakpoint
CREATE INDEX "rate_hit_slot" ON "rate_hit" USING btree ("slot");
--> statement-breakpoint
ALTER TABLE "rate_hit" ENABLE ROW LEVEL SECURITY;
