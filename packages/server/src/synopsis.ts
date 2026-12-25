// Descriptions for anime. The open anime catalog has none, so a missing one is asked for
// from Kitsu's public API the first time a title is shown, and kept. One small request for
// the titles on screen, never a crawl of their catalog.
import { sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';

const API = 'https://kitsu.io/api/edge/anime';
/** Marks text that came from Kitsu, so it can be credited where it is shown. */
export const KITSU_RIGHTS = 'kitsu';
const PER_REQUEST = 20;
const asked = new Set<number>();
const MOST = 40;

type KitsuAnswer = { data?: Array<{ id?: unknown; attributes?: { synopsis?: unknown; titles?: Record<string, unknown> } }> };
type Found = { synopsis: string; english: string | null };

async function ask(ids: string[]): Promise<Map<string, Found>> {
  const url = `${API}?filter%5Bid%5D=${ids.map(encodeURIComponent).join(',')}&fields%5Banime%5D=synopsis,titles&page%5Blimit%5D=${PER_REQUEST}`;
  const res = await fetch(url, { headers: { accept: 'application/vnd.api+json' }, signal: AbortSignal.timeout(3500) });
  if (!res.ok) throw new Error(`Kitsu answered ${res.status}`);
  const body = (await res.json()) as KitsuAnswer;
  const out = new Map<string, Found>();
  for (const item of body.data ?? []) {
    if (typeof item.id !== 'string') continue;
    const titles = item.attributes?.titles ?? {};
    const english = [titles.en, titles.en_us].find((t): t is string => typeof t === 'string' && t.trim() !== '');
    out.set(item.id, { synopsis: typeof item.attributes?.synopsis === 'string' ? item.attributes.synopsis.trim().slice(0, 8000) : '', english: english ? english.trim().slice(0, 300) : null });
  }
  return out;
}

/**
 * Fetches and stores descriptions for those of the given anime that have none yet.
 * A title Kitsu has no text for is stored as empty, so it is not asked about again.
 * Never throws: a description is not worth failing a page over.
 */
export async function fillSynopses(db: Db, titleIds: number[]): Promise<void> {
  const ids = [...new Set(titleIds)].filter((id) => Number.isSafeInteger(id) && id > 0);
  if (ids.length === 0) return;
  try {
    const all = (await db.execute(sql`
      select t.id, x.external_id as kitsu from title t join title_external_id x on x.title_id = t.id and x.site = 'kitsu'
      where t.id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)}) and t.media = 'anime' and x.external_id ~ '^[0-9]+$'
        and (t.synopsis is null or (t.synopsis_rights = ${KITSU_RIGHTS} and not exists (select 1 from title_name n where n.title_id = t.id and n.source = 'kitsu')))
      limit ${MOST}`)) as unknown as Array<{ id: number | string; kitsu: string }>;
    // A title Kitsu has no English name for would be asked about on every visit: once per running copy is enough.
    const rows = all.filter((r) => !asked.has(Number(r.id)));
    for (const r of rows) asked.add(Number(r.id));
    if (rows.length === 0) return;
    const groups: Array<typeof rows> = [];
    for (let i = 0; i < rows.length; i += PER_REQUEST) groups.push(rows.slice(i, i + PER_REQUEST));
    const answers = await Promise.all(groups.map((group) => ask(group.map((r) => r.kitsu))));
    // Only what Kitsu answered about: a title it skipped is asked for again another time.
    const got = rows.flatMap((r, i) => {
      const found = answers[Math.floor(i / PER_REQUEST)]?.get(r.kitsu);
      return found ? [{ id: Number(r.id), ...found }] : [];
    });
    if (got.length === 0) return;
    // All of it in three statements, not three per title: each one is a trip to the database.
    await db.execute(sql`update title t set synopsis = v.synopsis, synopsis_rights = ${KITSU_RIGHTS}
      from (values ${sql.join(got.map((g) => sql`(${g.id}::bigint, ${g.synopsis}::text)`), sql`, `)}) as v(id, synopsis)
      where t.id = v.id and t.synopsis is null`);
    // The English name, so links and share cards can use the name most readers know.
    const named = got.flatMap((g) => (g.english ? [{ id: g.id, english: g.english }] : []));
    if (named.length === 0) return;
    await db.execute(sql`insert into data_source (id, name, url, licence, licence_url, attribution, notes)
      values ('kitsu', 'Kitsu', 'https://kitsu.app', 'Kitsu API terms', 'https://kitsu.docs.apiary.io', 'Descriptions and English names from Kitsu.', 'Looked up one title at a time, when a reader opens it.')
      on conflict (id) do nothing`);
    await db.execute(sql`insert into title_name (title_id, source, position, text, lang, kind)
      values ${sql.join(named.map((n) => sql`(${n.id}, 'kitsu', 0, ${n.english}, 'en', 'official')`), sql`, `)} on conflict do nothing`);
  } catch {
    // Kitsu slow or away: the page shows without a description and tries again next time.
  }
}
