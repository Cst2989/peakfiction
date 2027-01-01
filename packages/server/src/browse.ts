// Lists of titles that share something: a tag, or a person or studio who made them.
import { coverSrcLarge, sql, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import type { Media } from './lexicon';
import { summarize } from './titles';
import type { TitleSummary } from './titles';

const { title } = schema;

export type BrowseBy = { tag: string } | { creator: string };
export type BrowsePage = {
  /** The tag or name as the catalog writes it. */
  name: string;
  /** How many titles there are of each kind, so the screen can offer the right tabs. */
  counts: { anime: number; manga: number };
  items: TitleSummary[];
  /** Pass as `offset` for the next page. Null at the end. */
  next: number | null;
};

const PAGE = 24;
/** Deep pages cost more than they are worth: the list stops here. */
const MAX_OFFSET = 1200;
/** Up to this many matches, the titles are fetched and sorted; above it, titles are walked in order instead. */
const SMALL = 3000;

/** Cleans what came from a link. Null when it cannot be a tag or a name. */
export function browseTerm(raw: string | null | undefined): string | null {
  const term = (raw ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  return term.length >= 1 && term.length <= 120 ? term : null;
}

/** A tag's page, read off the ready-ordered list (tag_title): the same cost for a rare tag as for "comedy". */
async function tagPage(db: Db, tag: string, media: Media, offset: number): Promise<{ name: string | null; counts: { anime: number; manga: number }; ids: number[] }> {
  const term = tag.toLowerCase();
  // The counts are kept ready in tag_stat; they include the few adult titles the list leaves out, so they can be slightly high.
  // Any one spelling of the name will do: sorting every row of a common tag to choose one costs seconds.
  const [head] = (await db.execute(sql`
    select (select m.tag from title_tag m where lower(m.tag) = ${term} limit 1) as name,
      coalesce((select c.anime from tag_stat c where c.tag = ${term}), 0)::int as anime,
      coalesce((select c.manga from tag_stat c where c.tag = ${term}), 0)::int as manga`)) as unknown as Array<{ name: string | null; anime: number; manga: number }>;
  const found = (await db.execute(sql`
    select x.title_id as id from tag_title x where x.media = ${media} and x.tag = ${term}
    order by x.popularity desc, x.title_id limit ${PAGE + 1} offset ${offset}`)) as unknown as Array<{ id: number | string }>;
  return { name: head?.name ?? null, counts: { anime: head?.anime ?? 0, manga: head?.manga ?? 0 }, ids: found.map((f) => Number(f.id)) };
}

async function titlesIn(db: Db, order: number[]): Promise<TitleSummary[]> {
  const loaded = order.length ? await db.select().from(title).where(sql`${title.id} in (${sql.join(order.map((i) => sql`${i}`), sql`, `)})`) : [];
  const byId = new Map(loaded.map((r) => [r.id, r]));
  return order.flatMap((id) => { const r = byId.get(id); return r ? [summarize(r, [])] : []; });
}

/**
 * Titles with a tag, or by a creator, the most widely known first. Case is ignored, since
 * the two catalog sources write the same tag differently. Adult titles are left out.
 */
export async function browseTitles(db: Db, by: BrowseBy, opts: { media: Media; offset?: number }): Promise<BrowsePage> {
  const offset = Math.min(Math.max(Math.trunc(opts.offset ?? 0), 0), MAX_OFFSET);
  if ('tag' in by) {
    const page = await tagPage(db, by.tag, opts.media, offset);
    const items = await titlesIn(db, page.ids);
    return { name: page.name ?? by.tag, counts: page.counts, items: items.slice(0, PAGE), next: page.ids.length > PAGE && offset + PAGE <= MAX_OFFSET ? offset + PAGE : null };
  }
  // A creator: far fewer rows than a tag, so no ready-ordered list is kept for them.
  const term = by.creator.toLowerCase();
  const table = sql`title_credit`;
  const column = sql`name`;
  // count(*), not count(distinct title_id): a title has a tag once per source, and only this form can be
  // answered without opening the table.
  // Counted from the index alone, by which catalog source the row came from: one source is all anime, the other all manga.
  // It includes the few adult titles the list itself leaves out, so it can be slightly high.
  const [head] = (await db.execute(sql`
    select (select m.${column} from ${table} m where lower(m.${column}) = ${term} order by m.${column} limit 1) as name,
      (select count(*)::int from ${table} m where lower(m.${column}) = ${term} and m.source = 'aod') as anime,
      (select count(*)::int from ${table} m where lower(m.${column}) = ${term} and m.source <> 'aod') as manga`)) as unknown as Array<{ name: string | null; anime: number; manga: number }>;
  const size = (head?.anime ?? 0) + (head?.manga ?? 0);
  // Two ways to the same page, because one query shape cannot be fast at both ends:
  // - a rare tag or name: fetch its few titles by index, then sort them;
  // - a common tag: walk titles from the best known down and keep those that have it. Sorting
  //   seventy thousand comedies to show twenty-four takes many seconds on a cold database.
  const page = size <= SMALL
    ? sql`with ids as materialized (select distinct m.title_id from ${table} m where lower(m.${column}) = ${term})
        select t.id from ids join title t on t.id = ids.title_id
        where t.media = ${opts.media} and not t.nsfw and t.removed_at is null
        order by t.popularity desc, t.id limit ${PAGE + 1} offset ${offset}`
    // A scalar subquery, not EXISTS: it is checked row by row and cannot be turned into a join over every match.
    : sql`select t.id from title t
        where t.media = ${opts.media} and not t.nsfw and t.removed_at is null
          and (select true from ${table} m where m.title_id = t.id and lower(m.${column}) = ${term} limit 1)
        order by t.popularity desc, t.id limit ${PAGE + 1} offset ${offset}`;
  // For a short list the reader can see a wrong total, so it is counted exactly: cheap at this size.
  const exact = size > 0 && size <= SMALL
    ? ((await db.execute(sql`
        with ids as materialized (select distinct m.title_id from ${table} m where lower(m.${column}) = ${term})
        select count(*) filter (where t.media = 'anime')::int as anime, count(*) filter (where t.media = 'manga')::int as manga
        from ids join title t on t.id = ids.title_id where not t.nsfw and t.removed_at is null`)) as unknown as Array<{ anime: number; manga: number }>)[0]
    : undefined;
  const found = (await db.execute(page)) as unknown as Array<{ id: number | string }>;
  const order = found.map((f) => Number(f.id));
  const loaded = order.length ? await db.select().from(title).where(sql`${title.id} in (${sql.join(order.map((i) => sql`${i}`), sql`, `)})`) : [];
  const byId = new Map(loaded.map((r) => [r.id, r]));
  const rows = order.flatMap((id) => { const r = byId.get(id); return r ? [r] : []; });
  const more = rows.length > PAGE && offset + PAGE <= MAX_OFFSET;
  return {
    name: head?.name ?? by.creator,
    counts: exact ?? { anime: head?.anime ?? 0, manga: head?.manga ?? 0 },
    items: rows.slice(0, PAGE).map((r) => summarize(r, [])),
    next: more ? offset + PAGE : null,
  };
}

export const FIND_SORTS = ['popularity', 'score'] as const;
export type FindSort = (typeof FIND_SORTS)[number];
export type FindFilter = {
  media: Media;
  /** An anime season: both or neither. */
  season?: { season: string; year: number } | null;
  year?: number | null;
  /** The catalog's own words: finished, ongoing, upcoming for anime; completed, releasing, hiatus, cancelled, upcoming for manga. */
  status?: string | null;
  format?: string | null;
  genre?: string | null;
  tag?: string | null;
  studio?: string | null;
  /** Leave out titles tagged ecchi. Adult titles are always left out. */
  noEcchi?: boolean;
  sort?: FindSort;
  limit?: number;
  offset?: number;
};
export type FoundTitle = { title: TitleSummary; status: string; startDate: string | null; endDate: string | null; season: string | null; /** The average across other sites, out of 10. */ score: number | null; ecchi: boolean; coverLarge: string | null };

/** Among titles this well known, the best scored come first: it keeps a title with three votes off the top. */
const SCORE_POOL = 1500;

/**
 * Titles that fit every filter given, the most widely known first, or the best scored among the widely known.
 * Adult titles are never returned. Each filter narrows; none given lists the best known of the medium.
 */
export async function findTitles(db: Db, f: FindFilter): Promise<{ items: FoundTitle[]; next: number | null }> {
  const limit = Math.min(Math.max(Math.trunc(f.limit ?? 20), 1), 50);
  const offset = Math.min(Math.max(Math.trunc(f.offset ?? 0), 0), MAX_OFFSET);
  const has = (term: string) => sql`(select true from title_tag g where g.title_id = t.id and lower(g.tag) = ${term.toLowerCase()} limit 1)`;
  const wants = [
    sql`t.media = ${f.media}`, sql`not t.nsfw`, sql`t.removed_at is null`,
    f.season ? sql`t.year = ${f.season.year} and t.season = ${f.season.season}` : f.year ? sql`t.year = ${f.year}` : null,
    f.status ? sql`t.status = ${f.status}` : null,
    f.format ? sql`t.format = ${f.format}` : null,
    f.genre ? has(f.genre) : null,
    f.tag ? has(f.tag) : null,
    f.studio ? sql`(select true from title_credit c where c.title_id = t.id and c.role = 'studio' and lower(c.name) = ${f.studio.toLowerCase()} limit 1)` : null,
    f.noEcchi ? sql`not exists (select 1 from title_tag g where g.title_id = t.id and lower(g.tag) = 'ecchi')` : null,
  ].filter((w) => w !== null);
  const where = sql.join(wants, sql` and `);
  const score = sql`(select r.score from title_rating r where r.title_id = t.id and r.site = 'combined')`;
  const query = f.sort === 'score'
    ? sql`with pool as materialized (select t.id, ${score} as score from title t where ${where} and t.status <> 'upcoming' order by t.popularity desc, t.id limit ${SCORE_POOL})
        select id from pool where score is not null order by score desc, id limit ${limit + 1} offset ${offset}`
    : sql`select t.id from title t where ${where} order by t.popularity desc, t.id limit ${limit + 1} offset ${offset}`;
  const found = (await db.execute(query)) as unknown as Array<{ id: number | string }>;
  const order = found.map((r) => Number(r.id));
  const ids = order.slice(0, limit);
  if (ids.length === 0) return { items: [], next: null };
  const list = sql.join(ids.map((i) => sql`${i}`), sql`, `);
  const rows = await db.select().from(title).where(sql`${title.id} in (${list})`);
  const extra = (await db.execute(sql`
    select t.id, ${score} as score, exists (select 1 from title_tag g where g.title_id = t.id and lower(g.tag) = 'ecchi') as ecchi
    from title t where t.id in (${list})`)) as unknown as Array<{ id: number | string; score: number | null; ecchi: boolean }>;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const more = new Map(extra.map((e) => [Number(e.id), e]));
  return {
    items: ids.flatMap((id) => {
      const r = byId.get(id);
      const e = more.get(id);
      return r ? [{ title: summarize(r, []), status: r.status, startDate: r.startDate, endDate: r.endDate, season: r.season && r.year ? `${r.season} ${r.year}` : null, score: r.status === 'upcoming' || e?.score === null || e?.score === undefined ? null : Math.round(Number(e.score) * 10) / 10, ecchi: e?.ecchi === true, coverLarge: coverSrcLarge(r.coverUrl) }] : [];
    }),
    next: order.length > limit && offset + limit <= MAX_OFFSET ? offset + limit : null,
  };
}

/** A large cover link for each of these titles, for callers that hold only summaries. Titles without one are left out. */
export async function largeCovers(db: Db, ids: number[]): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  if (ids.length === 0) return out;
  const rows = await db.select({ id: title.id, cover: title.coverUrl }).from(title).where(sql`${title.id} in (${sql.join([...new Set(ids)].map((i) => sql`${i}`), sql`, `)})`);
  for (const r of rows) {
    const link = coverSrcLarge(r.cover);
    if (link) out.set(r.id, link);
  }
  return out;
}
