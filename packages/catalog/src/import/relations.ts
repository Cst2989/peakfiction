// Loads how titles relate to each other, from the two dumps we already use.
// Usage: pnpm import:relations. Reads data/dumps/, writes title_relation. Safe to run again.
//
// Manga to manga: the MangaBaka dump names the relation (sequel, side story, …).
// Anime to anime: the anime-offline-database lists related anime without saying how.
// Manga to anime: neither dump links them. MangaBaka says which manga have an anime, and
// for those we pair the two when they share a name. A guess, kept narrow on purpose.
import { createReadStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { connect } from '../db';
import type { Db } from '../db';
import { externalIdFromUrl } from './aod-parse';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const BATCH = 2000;

/**
 * The dump's relation names, as ours. Left out on purpose: parody, cameo and crossover
 * (mostly fan works), and contains/compilation (editions of the same thing).
 */
export const MANGA_KINDS: Readonly<Record<string, string>> = {
  sequel: 'sequel', prequel: 'prequel', side_story: 'side_story', spin_off: 'spin_off', alternative: 'alternative',
  adaptation: 'adaptation', source: 'source', main: 'parent', parent: 'parent', remake: 'remake', reboot: 'remake', series: 'related', other: 'related',
};

type MangaRow = { a: string; b: string; kind: string };
type AnimeRow = { site: string; ext: string; rsite: string; rext: string };

async function writeManga(db: Db, rows: MangaRow[]): Promise<void> {
  if (rows.length === 0) return;
  await db.execute(sql`
    insert into title_relation (title_id, related_id, kind)
    select distinct on (t.id, r.id) t.id, r.id, v.kind
    from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as v(a text, b text, kind text)
    join title t on t.primary_source = 'mangabaka' and t.source_key = v.a
    join title r on r.primary_source = 'mangabaka' and r.source_key = v.b
    where t.id <> r.id
    on conflict (title_id, related_id) do update set kind = excluded.kind`);
}

async function writeAnime(db: Db, rows: AnimeRow[]): Promise<void> {
  if (rows.length === 0) return;
  // Both directions: the dump lists a relation on either title, not always on both.
  await db.execute(sql`
    with pairs as (
      select distinct x.title_id as a, y.title_id as b
      from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as v(site text, ext text, rsite text, rext text)
      join title_external_id x on x.site = v.site and x.external_id = v.ext
      join title_external_id y on y.site = v.rsite and y.external_id = v.rext
      join title ta on ta.id = x.title_id and ta.media = 'anime'
      join title tb on tb.id = y.title_id and tb.media = 'anime'
      where x.title_id <> y.title_id)
    insert into title_relation (title_id, related_id, kind)
    select a, b, 'related' from pairs union select b, a, 'related' from pairs
    on conflict (title_id, related_id) do nothing`);
}

/** Manga the dump says have an anime, paired with anime of exactly the same name. At most three per manga, oldest first. */
async function pairAdaptations(db: Db, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await db.execute(sql`
    with manga as (
      select t.id from jsonb_array_elements_text(${JSON.stringify(keys)}::jsonb) as k(key)
      join title t on t.primary_source = 'mangabaka' and t.source_key = k.key),
    matched as (
      select m.id as manga_id, a.id as anime_id, row_number() over (partition by m.id order by a.year nulls last, a.id) as n
      from manga m
      join title_name mn on mn.title_id = m.id and length(mn.text) >= 3
      join title_name an on lower(an.text) = lower(mn.text)
      join title a on a.id = an.title_id and a.media = 'anime' and a.removed_at is null
      group by m.id, a.id, a.year),
    pairs as (select manga_id, anime_id from matched where n <= 3)
    insert into title_relation (title_id, related_id, kind)
    select manga_id, anime_id, 'adaptation' from pairs union select anime_id, manga_id, 'source' from pairs
    on conflict (title_id, related_id) do nothing`);
}

const { db, close } = connect();
try {
  const dump = new DatabaseSync(join(root, 'data/dumps/mangabaka/series.sqlite'), { readOnly: true });
  let manga = 0;
  let batch: MangaRow[] = [];
  for (const r of dump.prepare('select series_id, to_series_id, relation_type from series_relationships').iterate()) {
    const kind = MANGA_KINDS[String(r.relation_type)];
    if (!kind) continue;
    batch.push({ a: String(r.series_id), b: String(r.to_series_id), kind });
    if (batch.length >= BATCH) { await writeManga(db, batch); manga += batch.length; batch = []; }
  }
  await writeManga(db, batch);
  console.log(`manga relations sent: ${manga + batch.length}`);
  const withAnime = dump.prepare('select id from series where anime_exists = 1').all().map((r) => String(r.id));
  dump.close();

  let anime = 0;
  let rows: AnimeRow[] = [];
  const pending: AnimeRow[][] = [];
  const lines = createInterface({ input: createReadStream(join(root, 'data/dumps/aod/anime-offline-database.jsonl'), 'utf8'), crlfDelay: Infinity });
  for await (const line of lines) {
    let v: unknown;
    try { v = JSON.parse(line); } catch { continue; }
    if (typeof v !== 'object' || v === null) continue;
    const record = v as { sources?: unknown; relatedAnime?: unknown };
    const idOf = (list: unknown) => (Array.isArray(list) ? list.map((s) => (typeof s === 'string' ? externalIdFromUrl(s) : null)).find((x) => x !== null) : null);
    const own = idOf(record.sources);
    if (!own || !Array.isArray(record.relatedAnime)) continue;
    // One link per related anime is enough: the dump repeats each one for every site it is on.
    const seen = new Set<string>();
    for (const url of record.relatedAnime) {
      const other = typeof url === 'string' ? externalIdFromUrl(url) : null;
      if (!other || seen.has(`${other.site}:${other.externalId}`)) continue;
      seen.add(`${other.site}:${other.externalId}`);
      rows.push({ site: own.site, ext: own.externalId, rsite: other.site, rext: other.externalId });
      if (rows.length >= BATCH) { pending.push(rows); rows = []; }
    }
  }
  pending.push(rows);
  for (const part of pending) { await writeAnime(db, part); anime += part.length; }
  console.log(`anime relations sent: ${anime}`);

  for (let i = 0; i < withAnime.length; i += BATCH) await pairAdaptations(db, withAnime.slice(i, i + BATCH));
  console.log(`manga with an anime checked for a match by name: ${withAnime.length}`);
} finally {
  await close();
}
