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

/** Cleans what came from a link. Null when it cannot be a tag or a name. */
export function browseTerm(raw: string | null | undefined): string | null {
  const term = (raw ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  return term.length >= 1 && term.length <= 120 ? term : null;
}

/**
 * Titles with a tag, or by a creator, the most widely known first. Case is ignored, since
 * the two catalog sources write the same tag differently. Adult titles are left out.
 */
export async function browseTitles(db: Db, by: BrowseBy, opts: { media: Media; offset?: number }): Promise<BrowsePage> {
  const offset = Math.min(Math.max(Math.trunc(opts.offset ?? 0), 0), MAX_OFFSET);
  const term = ('tag' in by ? by.tag : by.creator).toLowerCase();
  const matching = 'tag' in by
    ? sql`select g.title_id from title_tag g where lower(g.tag) = ${term}`
    : sql`select c.title_id from title_credit c where lower(c.name) = ${term}`;
  const written = 'tag' in by
    ? sql`select g.tag from title_tag g where lower(g.tag) = ${term} order by g.tag limit 1`
    : sql`select c.name from title_credit c where lower(c.name) = ${term} order by c.name limit 1`;
  const visible = sql`not t.nsfw and t.removed_at is null and t.id in (${matching})`;
  const [head] = (await db.execute(sql`
    select (${written}) as name,
      (select count(*)::int from title t where t.media = 'anime' and ${visible}) as anime,
      (select count(*)::int from title t where t.media = 'manga' and ${visible}) as manga`)) as unknown as Array<{ name: string | null; anime: number; manga: number }>;
  const rows = await db.select().from(title)
    .where(sql`${title.media} = ${opts.media} and not ${title.nsfw} and ${title.removedAt} is null and ${title.id} in (${matching})`)
    .orderBy(sql`${title.popularity} desc`, title.id)
    .limit(PAGE + 1).offset(offset);
  const more = rows.length > PAGE && offset + PAGE <= MAX_OFFSET;
  return {
    name: head?.name ?? ('tag' in by ? by.tag : by.creator),
    counts: { anime: head?.anime ?? 0, manga: head?.manga ?? 0 },
    items: rows.slice(0, PAGE).map((r) => summarize(r, [])),
    next: more ? offset + PAGE : null,
  };
}
