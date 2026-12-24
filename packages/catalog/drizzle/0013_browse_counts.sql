-- With the source in the index, "how many anime and how many manga have this tag" is answered from the index alone.
DROP INDEX "title_tag_lower";--> statement-breakpoint
CREATE INDEX "title_tag_lower" ON "title_tag" USING btree (lower("tag"),"source");--> statement-breakpoint
DROP INDEX "title_credit_name";--> statement-breakpoint
CREATE INDEX "title_credit_name" ON "title_credit" USING btree (lower("name"),"source");
