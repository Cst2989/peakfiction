CREATE TABLE "notification" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"did" text NOT NULL,
	"kind" text NOT NULL,
	"title_id" bigint NOT NULL,
	"mark" text DEFAULT '' NOT NULL,
	"because_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	"email_at" timestamp with time zone,
	"push_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_title_id_title_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."title"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_because_id_title_id_fk" FOREIGN KEY ("because_id") REFERENCES "public"."title"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "notification_once" ON "notification" USING btree ("did","kind","title_id","mark");
--> statement-breakpoint
CREATE INDEX "notification_did_created" ON "notification" USING btree ("did","created_at");
--> statement-breakpoint
CREATE INDEX "notification_email_due" ON "notification" USING btree ("created_at") WHERE email_at is null;
--> statement-breakpoint
CREATE INDEX "notification_push_due" ON "notification" USING btree ("created_at") WHERE push_at is null;
--> statement-breakpoint
ALTER TABLE "notification" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "notify_setting" (
	"did" text PRIMARY KEY NOT NULL,
	"email" text,
	"email_verified_at" timestamp with time zone,
	"email_token_hash" text,
	"email_on" boolean DEFAULT true NOT NULL,
	"push_on" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notify_setting" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "push_target" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"did" text NOT NULL,
	"kind" text NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text,
	"auth" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "push_target_endpoint" ON "push_target" USING btree ("endpoint");
--> statement-breakpoint
CREATE INDEX "push_target_did" ON "push_target" USING btree ("did");
--> statement-breakpoint
ALTER TABLE "push_target" ENABLE ROW LEVEL SECURITY;
