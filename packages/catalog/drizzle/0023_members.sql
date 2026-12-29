CREATE TABLE "member" (
	"did" text PRIMARY KEY NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"joined_day" date NOT NULL,
	"last_day" date,
	"active_days" integer DEFAULT 0 NOT NULL,
	"source" text
);
--> statement-breakpoint
CREATE INDEX "member_joined_day" ON "member" USING btree ("joined_day");
--> statement-breakpoint
CREATE INDEX "member_last_day" ON "member" USING btree ("last_day");
--> statement-breakpoint
ALTER TABLE "member" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "member_day" (
	"did" text NOT NULL,
	"day" date NOT NULL,
	CONSTRAINT "member_day_did_day_pk" PRIMARY KEY("did","day")
);
--> statement-breakpoint
CREATE INDEX "member_day_day" ON "member_day" USING btree ("day");
--> statement-breakpoint
ALTER TABLE "member_day" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "member_feature" (
	"did" text NOT NULL,
	"event" text NOT NULL,
	"first_day" date NOT NULL,
	"last_day" date NOT NULL,
	"days" integer DEFAULT 1 NOT NULL,
	"uses" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "member_feature_did_event_pk" PRIMARY KEY("did","event")
);
--> statement-breakpoint
CREATE INDEX "member_feature_event" ON "member_feature" USING btree ("event");
--> statement-breakpoint
ALTER TABLE "member_feature" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
INSERT INTO "member" ("did", "joined_at", "joined_day")
SELECT s."did", coalesce(a."created_at", now()), (coalesce(a."created_at", now()) at time zone 'utc')::date
FROM (SELECT "did" FROM "app_session" UNION SELECT "did" FROM "oauth_session") s
LEFT JOIN "actor" a ON a."did" = s."did"
ON CONFLICT DO NOTHING;
