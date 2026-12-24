// "For you" on Home: what came out for the titles a person follows.
// Chapter news comes from the imports (release_event); a new season is read from the catalog itself.
import { sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { getTitleRow, summarize } from './titles';
import type { TitleSummary } from './titles';

export type NewsItem = {
  kind: 'chapters' | 'airing' | 'season';
  title: TitleSummary;
  /** The news in a few words: "Chapter 371 is out". */
  headline: string;
  /** Why this person is told: "You are on chapter 368". */
  detail: string;
  /** When we noticed, ISO. Null for a season, which has no single moment. */
  at: string | null;
};

const NEWS_DAYS = 30;

/** The words for new chapters, given where the reader is. */
export function chapterNews(to: number, progress: number): { headline: string; detail: string } {
  const behind = to - progress;
  return {
    headline: `Chapter ${to} is out`,
    detail: progress === 0 ? 'You have not started it yet' : behind === 1 ? `Next after chapter ${progress}, where you are` : `${behind} new since chapter ${progress}, where you are`,
  };
}

/**
 * News for one person, newest first:
 * new chapters of manga they are reading or have on hold, past where they are;
 * anime on their plan that started airing; and anime now airing that belong with a series they watched.
 */
export async function newsFor(db: Db, did: string, limit = 12, now: Date = new Date()): Promise<NewsItem[]> {
  const since = new Date(now.getTime() - NEWS_DAYS * 86_400_000).toISOString();
  const events = (await db.execute(sql`
    select distinct on (r.title_id) r.title_id as id, r.kind, r.to_count as to, r.at, e.progress
    from release_event r join entry e on e.title_id = r.title_id and e.did = ${did}
    join title t on t.id = r.title_id
    where r.at > ${since} and t.removed_at is null and (
      (r.kind = 'chapters' and e.status in ('inProgress', 'onHold') and r.to_count > e.progress)
      or (r.kind = 'airing' and e.status = 'planned'))
    order by r.title_id, r.at desc`)) as unknown as Array<{ id: number | string; kind: 'chapters' | 'airing'; to: number | null; at: Date | string; progress: number }>;
  // A series the person watched, and something of it that is airing now and not in their library.
  const seasons = (await db.execute(sql`
    select distinct on (y.id) y.id, x.title_main as watched
    from entry e join title x on x.id = e.title_id and x.media = 'anime'
    join title_relation r on r.title_id = x.id
    join title y on y.id = r.related_id and y.media = 'anime' and y.status = 'ongoing' and y.removed_at is null and not y.nsfw
    where e.did = ${did} and e.status in ('completed', 'inProgress') and y.year >= ${now.getUTCFullYear() - 1} and (x.year is null or y.year >= x.year)
      and not exists (select 1 from entry mine where mine.did = ${did} and mine.title_id = y.id)
    order by y.id, e.updated_at desc limit 3`)) as unknown as Array<{ id: number | string; watched: string }>;

  const out: NewsItem[] = [];
  for (const ev of events) {
    const row = await getTitleRow(db, Number(ev.id));
    if (!row) continue;
    const at = new Date(ev.at).toISOString();
    if (ev.kind === 'chapters' && ev.to !== null) out.push({ kind: 'chapters', title: summarize(row, []), ...chapterNews(ev.to, ev.progress), at });
    else if (ev.kind === 'airing') out.push({ kind: 'airing', title: summarize(row, []), headline: 'Started airing', detail: 'On your plan to watch', at });
  }
  out.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));
  for (const s of seasons) {
    const row = await getTitleRow(db, Number(s.id));
    if (row) out.push({ kind: 'season', title: summarize(row, []), headline: 'Airing now', detail: `From a series you watched: ${s.watched}`, at: null });
  }
  return out.slice(0, limit);
}
