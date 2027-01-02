import { inArray, sql } from 'drizzle-orm';
import type { Db } from './db';
import { titleName } from './schema';
import { coverSrc } from './cover';
import { groupHits } from './search-group';
import type { Hit, SearchGroup } from './search-group';

export const MIN_QUERY = 2;
export const MAX_QUERY = 100;
/** Fewer results than this from plain matching, and typo-forgiving matching is tried too. */
const FEW = 4;

/**
 * The stretch of the sorted names that holds every name starting with the text, for plain Latin text only:
 * other scripts sort in ways this cannot rely on, and go straight to the wider match.
 */
export function startRange(q: string): { from: string; to: string; like: string } | null {
  if (!/^[\x20-\x7e]+$/.test(q)) return null;
  const lower = q.toLowerCase();
  // The database sorts by letters and digits first and looks at spaces and punctuation last, so the stretch is
  // bounded by the text up to its last letter or digit that has a next one ("re:z" is bounded as "re" to "rf").
  // It may take in a few names too many; the exact check on the whole text drops those.
  const from = lower.replace(/[^a-y0-8]+$/, '');
  if (from === '') return null;
  const to = from.slice(0, -1) + String.fromCharCode(from.charCodeAt(from.length - 1) + 1);
  return { from, to, like: `${lower.replace(/[\\%_]/g, (c) => `\\${c}`)}%` };
}

type Row = {
  id: number; media: 'anime' | 'manga'; format: string; title: string; year: number | null;
  episodes: number | null; chapters: number | null; volumes: number | null; status: string; score: number; links: number; cover: string | null;
};

/**
 * Finds titles by any of their names, in any language, forgiving typos.
 * Adult titles are left out unless asked for. Results come grouped by work.
 */
export async function searchTitles(db: Db, rawQuery: string, opts: { includeAdult?: boolean; limit?: number } = {}): Promise<SearchGroup[]> {
  const q = rawQuery.trim().slice(0, MAX_QUERY);
  if (q.length < MIN_QUERY) return [];
  const limit = Math.min(Math.max(opts.limit ?? 40, 1), 60);
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  // Each lookup gets a few seconds and no more. A search that would take longer is given up, so that one
  // slow search can never hold the database up for everyone else.
  const find = async (match: ReturnType<typeof sql>): Promise<Row[]> => db.transaction(async (tx) => {
    await tx.execute(sql`set local statement_timeout = '4s'`);
    return (await tx.execute(sql`
    with hits as (
      select n.title_id,
             max(case when lower(n.text) = lower(${q}) then 3
                      when lower(n.text) like lower(${q}) || '%' then 2
                      when n.text ilike ${like} then 1.5
                      else similarity(${q}, n.text) end) as score
      from title_name n
      where ${match}
      group by n.title_id
      order by score desc
      limit 400
    )
    select t.id::int as id, t.media, t.format, t.title_main as title, t.year::int as year,
           t.episodes, t.chapters, t.volumes, t.status, t.cover_url as cover, h.score::float8 as score,
           (select count(*)::int from title_external_id e where e.title_id = t.id) as links
    from hits h join title t on t.id = h.title_id
    where t.removed_at is null and (${opts.includeAdult === true} or not t.nsfw)
    order by h.score desc, links desc, t.id
    limit ${limit}`)) as unknown as Row[];
  });
  const slow = async (match: ReturnType<typeof sql>, fallback: Row[]): Promise<Row[]> => {
    try {
      return await find(match);
    } catch (error) {
      console.error('search gave up on the slow way', error instanceof Error ? error.message.slice(0, 120) : error);
      return fallback;
    }
  };
  // Three ways to match, cheapest first, each tried only when the one before found next to nothing.
  //  1. Names that start with the text: a short walk along the sorted names, fast however big the catalog is.
  //  2. Names that contain the text anywhere: a read of the trigram index, which is far heavier.
  //  3. Names that are close to the text: forgives typos, and weighs about ten thousand names.
  // Most searches are a title typed from its start, so most never leave the first.
  const range = startRange(q);
  let rows: Row[];
  if (q.length < 3) rows = await find(sql`lower(n.text) = lower(${q})`);
  else {
    rows = range ? await find(sql`lower(n.text) >= ${range.from} and lower(n.text) < ${range.to} and lower(n.text) like ${range.like}`) : [];
    if (rows.length < FEW) {
      const wider = await slow(sql`n.text ilike ${like}`, rows);
      if (wider.length >= rows.length) rows = wider;
    }
    if (rows.length < FEW && q.length >= 5) {
      const close = await slow(sql`(n.text ilike ${like} or n.text % ${q})`, rows);
      if (close.length >= rows.length) rows = close;
    }
  }
  if (rows.length === 0) return [];
  const names = await db
    .select({ titleId: titleName.titleId, text: titleName.text, lang: titleName.lang, kind: titleName.kind })
    .from(titleName)
    .where(inArray(titleName.titleId, rows.map((r) => r.id)));
  const byTitle = new Map<number, Hit['names'][number][]>();
  for (const n of names) {
    const list = byTitle.get(n.titleId);
    if (list) list.push(n);
    else byTitle.set(n.titleId, [n]);
  }
  return groupHits(rows.map((r) => ({ ...r, cover: coverSrc(r.cover), names: byTitle.get(r.id) ?? [] })));
}
