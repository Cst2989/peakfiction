-- Sign-in for assistants (the MCP connector): who registered, one-time codes, and the tokens an approved assistant holds.
CREATE TABLE "agent_client" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"redirect_uris" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_code" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"did" text NOT NULL,
	"redirect_uri" text NOT NULL,
	"challenge" text NOT NULL,
	"scope" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_token" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"grant_id" text NOT NULL,
	"client_id" text NOT NULL,
	"did" text NOT NULL,
	"scope" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "agent_token_did" ON "agent_token" USING btree ("did");
--> statement-breakpoint
CREATE INDEX "agent_token_grant" ON "agent_token" USING btree ("grant_id");
--> statement-breakpoint
ALTER TABLE "agent_client" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "agent_code" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "agent_token" ENABLE ROW LEVEL SECURITY;
