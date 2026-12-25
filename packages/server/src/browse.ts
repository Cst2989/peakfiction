// Lists of titles that share something: a tag, or a person or studio who made them.
import { sql, schema } from '@peakfiction/catalog';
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
