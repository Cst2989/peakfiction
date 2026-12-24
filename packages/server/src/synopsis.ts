// Descriptions for anime. The open anime catalog has none, so a missing one is asked for
// from Kitsu's public API the first time a title is shown, and kept. One small request for
// the titles on screen, never a crawl of their catalog.
import { sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';

const API = 'https://kitsu.io/api/edge/anime';
/** Marks text that came from Kitsu, so it can be credited where it is shown. */
export const KITSU_RIGHTS = 'kitsu';
const PER_REQUEST = 20;
const MOST = 40;

type KitsuAnswer = { data?: Array<{ id?: unknown; attributes?: { synopsis?: unknown } }> };

async function ask(ids: string[]): Promise<Map<string, string>> {
  const url = `${API}?filter%5Bid%5D=${ids.map(encodeURIComponent).join(',')}&fields%5Banime%5D=synopsis&page%5Blimit%5D=${PER_REQUEST}`;
  const res = await fetch(url, { headers: { accept: 'application/vnd.api+json' }, signal: AbortSignal.timeout(3500) });
  if (!res.ok) throw new Error(`Kitsu answered ${res.status}`);
  const body = (await res.json()) as KitsuAnswer;
  const out = new Map<string, string>();
  for (const item of body.data ?? []) {
    if (typeof item.id === 'string') out.set(item.id, typeof item.attributes?.synopsis === 'string' ? item.attributes.synopsis.trim().slice(0, 8000) : '');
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
    const rows = (await db.execute(sql`
      select t.id, x.external_id as kitsu from title t join title_external_id x on x.title_id = t.id and x.site = 'kitsu'
      where t.id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)}) and t.media = 'anime' and t.synopsis is null and x.external_id ~ '^[0-9]+$'
      limit ${MOST}`)) as unknown as Array<{ id: number | string; kitsu: string }>;
    if (rows.length === 0) return;
    const groups: Array<typeof rows> = [];
    for (let i = 0; i < rows.length; i += PER_REQUEST) groups.push(rows.slice(i, i + PER_REQUEST));
    await Promise.all(groups.map(async (group) => {
      const found = await ask(group.map((r) => r.kitsu));
      for (const r of group) {
        // Only what Kitsu answered about: a title it skipped is asked for again another time.
        const text = found.get(r.kitsu);
        if (text === undefined) continue;
        await db.execute(sql`update title set synopsis = ${text}, synopsis_rights = ${KITSU_RIGHTS} where id = ${Number(r.id)} and synopsis is null`);
      }
    }));
  } catch {
    // Kitsu slow or away: the page shows without a description and tries again next time.
  }
}
