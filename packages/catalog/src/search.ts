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
  // Trigram matching needs three characters. Shorter queries only match a whole name ("86", "K").
  const find = async (match: ReturnType<typeof sql>): Promise<Row[]> => (await db.execute(sql`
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
  // Names that contain the words come first: a quick read of the index. Matching that forgives
  // typos weighs about ten thousand names for every search, so it is kept for when the quick
  // way finds next to nothing, which is when a typo is the likely reason.
  let rows = await find(q.length < 3 ? sql`lower(n.text) = lower(${q})` : sql`n.text ilike ${like}`);
  if (q.length >= 3 && rows.length < FEW) rows = await find(sql`(n.text ilike ${like} or n.text % ${q})`);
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
