-- Title search: typo-tolerant matching on every name a title has.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS title_name_text_trgm ON title_name USING gin (text gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS title_name_text_lower ON title_name (lower(text));
