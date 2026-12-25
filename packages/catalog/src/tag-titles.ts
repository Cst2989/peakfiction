// Rebuilds tag_title, the ready-ordered list of titles for every tag.
import { sql } from 'drizzle-orm';
import type { Db } from './db';

/**
 * Builds the new list beside the old one and swaps them, so readers are never left waiting
 * on a half-filled table. Takes a minute or two on the full catalog.
 */
export async function refreshTagTitles(db: Db): Promise<number> {
  await db.execute(sql`drop table if exists tag_title_next`);
  await db.execute(sql`create table tag_title_next (like tag_title including defaults)`);
  await db.execute(sql`
    insert into tag_title_next (media, tag, popularity, title_id, finished)
    select distinct t.media, lower(g.tag), t.popularity, t.id, t.status in ('finished', 'completed')
    from title_tag g join title t on t.id = g.title_id
    where not t.nsfw and t.removed_at is null`);
  await db.execute(sql`create unique index tag_title_walk_next on tag_title_next (media, tag, popularity desc, title_id)`);
  await db.execute(sql`alter table tag_title_next enable row level security`);
  await db.execute(sql`analyze tag_title_next`);
  await db.transaction(async (tx) => {
    await tx.execute(sql`drop table tag_title`);
    await tx.execute(sql`alter table tag_title_next rename to tag_title`);
    await tx.execute(sql`alter index tag_title_walk_next rename to tag_title_walk`);
  });
  const [row] = (await db.execute(sql`select count(*)::int as n from tag_title`)) as unknown as Array<{ n: number }>;
  return row?.n ?? 0;
}
