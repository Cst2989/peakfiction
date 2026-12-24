ALTER TABLE "list" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "list_public_updated" ON "list" USING btree ("updated_at") WHERE not hidden;
