// Loads what other sites' users scored each title, from the two dumps we already use.
// Usage: pnpm import:ratings. Reads data/dumps/, writes title_rating. Safe to run again.
//
// Manga: the MangaBaka dump lists a score per site, plus its own combined score.
// Anime: the anime-offline-database gives one combined score across the sites it tracks, not one per site.
import { createReadStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { connect } from '../db';
import type { Db } from '../db';
import { externalIdFromUrl } from './aod-parse';
import { refreshTagTitles } from '../tag-titles';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const BATCH = 2000;
/** The dump's names for sites, as ours. */
export const MANGA_SITES: Readonly<Record<string, string>> = { anilist: 'anilist', my_anime_list: 'myanimelist', kitsu: 'kitsu', anime_planet: 'anime-planet', manga_updates: 'mangaupdates', shikimori: 'shikimori' };

/** A 0 to 100 score as 0 to 10 with one decimal, or null when it is not a usable number. */
export function outOfTen(normalized: unknown): number | null {
  if (typeof normalized !== 'number' || !Number.isFinite(normalized) || normalized <= 0 || normalized > 100) return null;
  return Math.round(normalized) / 10;
}

type MangaRow = { key: string; site: string; score: number; votes: number | null };
type AnimeRow = { site: string; ext: string; score: number };

async function writeManga(db: Db, rows: MangaRow[]): Promise<void> {
  if (rows.length === 0) return;
  await db.execute(sql`
    insert into title_rating (title_id, site, score, votes)
    select t.id, v.site, v.score, v.votes
    from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as v(key text, site text, score real, votes int)
    join title t on t.primary_source = 'mangabaka' and t.source_key = v.key
    on conflict (title_id, site) do update set score = excluded.score, votes = excluded.votes`);
}

async function writeAnime(db: Db, rows: AnimeRow[]): Promise<void> {
  if (rows.length === 0) return;
  await db.execute(sql`
    insert into title_rating (title_id, site, score)
    select distinct on (x.title_id) x.title_id, 'combined', v.score
    from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as v(site text, ext text, score real)
    join title_external_id x on x.site = v.site and x.external_id = v.ext
    join title t on t.id = x.title_id and t.media = 'anime'
    order by x.title_id
    on conflict (title_id, site) do update set score = excluded.score`);
}

const { db, close } = connect();
let manga = 0;
let anime = 0;
try {
  const dump = new DatabaseSync(join(root, 'data/dumps/mangabaka/series.sqlite'), { readOnly: true });
  let batch: MangaRow[] = [];
  const flush = async () => { await writeManga(db, batch); manga += batch.length; batch = []; };
  for (const r of dump.prepare('select series_id, provider, rating_normalized from series_sources where rating_normalized is not null').iterate()) {
    const site = MANGA_SITES[String(r.provider)];
    const score = outOfTen(r.rating_normalized);
    if (!site || score === null) continue;
    batch.push({ key: String(r.series_id), site, score, votes: null });
    if (batch.length >= BATCH) await flush();
  }
  for (const r of dump.prepare('select series_id, rating, rating_count from series_stats where rating is not null').iterate()) {
    const score = outOfTen(r.rating);
    if (score === null) continue;
    batch.push({ key: String(r.series_id), site: 'combined', score, votes: typeof r.rating_count === 'number' ? r.rating_count : null });
    if (batch.length >= BATCH) await flush();
  }
  await flush();
  dump.close();
  console.log(`manga ratings sent: ${manga}`);

  let rows: AnimeRow[] = [];
  const lines = createInterface({ input: createReadStream(join(root, 'data/dumps/aod/anime-offline-database.jsonl'), 'utf8'), crlfDelay: Infinity });
  const pending: AnimeRow[][] = [];
  for await (const line of lines) {
    let v: unknown;
    try { v = JSON.parse(line); } catch { continue; }
    if (typeof v !== 'object' || v === null) continue;
    const record = v as { sources?: unknown; score?: { arithmeticMean?: unknown } };
    const mean = record.score?.arithmeticMean;
    const score = typeof mean === 'number' ? outOfTen(mean * 10) : null;
    const first = Array.isArray(record.sources) ? record.sources.map((s) => (typeof s === 'string' ? externalIdFromUrl(s) : null)).find((x) => x !== null) : null;
    if (score === null || !first) continue;
    rows.push({ site: first.site, ext: first.externalId, score });
    if (rows.length >= BATCH) { pending.push(rows); rows = []; }
  }
  pending.push(rows);
  for (const part of pending) { await writeAnime(db, part); anime += part.length; }
  console.log(`anime ratings sent: ${anime}`);
  // How widely known each title is, for ordering lists (see title.popularity).
  await db.execute(sql`update title t set popularity = coalesce((select r.votes from title_rating r where r.title_id = t.id and r.site = 'combined'), 0) where t.media = 'manga'`);
  // Anime: released and listed on most sites first, then by score. An unreleased anime's score is a handful of hopeful votes.
  await db.execute(sql`update title t set popularity = (select case when count(*) >= 9 and t.status in ('finished', 'ongoing') then 2000 when count(*) >= 6 then 1000 else 0 end from title_external_id x where x.title_id = t.id) + coalesce((select round(r.score * 10)::int from title_rating r where r.title_id = t.id and r.site = 'combined'), 0) where t.media = 'anime'`);
  await db.execute(sql`insert into tag_stat (tag, anime, manga) select lower(g.tag), count(*) filter (where g.source = 'aod'), count(*) filter (where g.source <> 'aod') from title_tag g group by 1 on conflict (tag) do update set anime = excluded.anime, manga = excluded.manga`);
  await refreshTagTitles(db);
  console.log('popularity and tag counts updated');
} finally {
  await close();
}
