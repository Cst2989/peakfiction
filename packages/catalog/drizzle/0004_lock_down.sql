-- Supabase publishes every table in "public" through its own web API. Row level
-- security with no policies shuts that door, so sign-in tokens and sessions can
-- only be read by our server, which connects as the table owner and is not
-- affected. On plain Postgres this changes nothing.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
