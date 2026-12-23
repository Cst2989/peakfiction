// Prints what is in the catalog, per source. Usage: pnpm stats
import { sql } from 'drizzle-orm';
import { connect } from './db';

const { db, close } = connect();
const rows = await db.execute(sql`
  select t.primary_source as source, t.media, count(*)::int as titles,
         count(*) filter (where t.nsfw)::int as adult,
         count(*) filter (where t.synopsis is not null)::int as with_synopsis,
         count(*) filter (where t.removed_at is not null)::int as removed
  from title t group by 1, 2 order by 1, 2`);
console.table(rows);
const runs = await db.execute(sql`select source, version, seen, skipped, removed, error, finished_at from import_run order by id desc limit 5`);
console.table(runs);
await close();
