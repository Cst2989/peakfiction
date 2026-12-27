// How an entry is placed in the feed. Kept apart from the queries so it can be tested by itself.
import { sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import type { Status } from './lexicon';

const HOUR = 3_600_000;

/**
 * Head starts, in hours. The feed is ordered by "when it happened plus a head start", so a
 * review posted now sits level with plain progress from twelve hours later. Everything
 * still sinks with time, and the order is a single number an index can walk.
 * The same hours are written into migration 0010 for entries that existed before it.
 */
export const FEED_WEIGHTS = {
  review: 12,
  score: 6,
  finished: 4,
  started: 1,
  dropped: 1,
  progress: 0,
  onHold: -1,
  planned: -2,
  /** Added on top for people the reader follows on Bluesky. */
  follow: 48,
} as const;

export const FOLLOW_BOOST_MS = FEED_WEIGHTS.follow * HOUR;

export type Rankable = { status: Status; progress: number; score: number | null; review: string | null; updatedAt: Date };

export function feedRank(e: Rankable, now: Date = new Date()): number {
  const w = FEED_WEIGHTS;
  const forStatus = e.status === 'completed' ? w.finished
    : e.status === 'dropped' ? w.dropped
      : e.status === 'onHold' ? w.onHold
        : e.status === 'planned' ? w.planned
          : e.progress <= 1 ? w.started : w.progress;
  const forWords = e.review && e.review.trim() ? w.review : e.score !== null ? w.score : 0;
  // Records come from the network: a date in the future must not pin an entry to the top.
  const when = Math.min(e.updatedAt.getTime(), now.getTime());
  return when + (forStatus + forWords) * HOUR;
}

/**
 * More than ten entries from one person inside one minute is an import, not someone
 * watching or reading: three of them stay in the feed. Looks only at that person's minute.
 */
export const FEED_PER_HOUR = 12;
export const FEED_PER_DAY = 40;

export async function markBursts(db: Db, did: string, at: Date): Promise<void> {
  const minute = sql`date_trunc('minute', ${at.toISOString()}::timestamptz)`;
  await db.execute(sql`
    update entry e set feed_hidden = (r.n > 3)
    from (select rkey, row_number() over (order by updated_at desc, rkey desc) as n, count(*) over () as burst
          from entry where did = ${did} and updated_at >= ${minute} and updated_at < ${minute} + interval '1 minute') r
    where e.did = ${did} and e.rkey = r.rkey and r.burst > 10 and e.feed_hidden is distinct from (r.n > 3)`);
  // And by when it reached us, which the writer cannot choose: one person holds at most
  // FEED_PER_HOUR places in the feed from any hour and FEED_PER_DAY from any day. Dates
  // written into the records can be spread out to slip past the rule above; arrival cannot.
  await db.execute(sql`
    update entry e set feed_hidden = true
    from (select rkey,
                 row_number() over (order by feed_rank desc, rkey desc) as in_day,
                 row_number() over (partition by indexed_at > now() - interval '1 hour' order by feed_rank desc, rkey desc) as in_hour,
                 indexed_at > now() - interval '1 hour' as recent
          from entry where did = ${did} and indexed_at > now() - interval '1 day' and not feed_hidden) r
    where e.did = ${did} and e.rkey = r.rkey and (r.in_day > ${FEED_PER_DAY} or (r.recent and r.in_hour > ${FEED_PER_HOUR}))`);
}

/** One feed item's place: rank first, then the keys, so no two items ever tie. */
export type Place = { rank: number; did: string; rkey: string };
export type Placed<T> = Place & { item: T };

const CURSOR = /^(-?\d{1,16})\|([^|]{1,200})\|([^|]{1,200})$/;
export const cursorOf = (p: Place): string => `${p.rank}|${p.did}|${p.rkey}`;
export function readFeedCursor(raw: string | null | undefined): Place | null {
  const m = raw ? CURSOR.exec(raw) : null;
  return m ? { rank: Number(m[1]), did: m[2] ?? '', rkey: m[3] ?? '' } : null;
}

/** Later in the feed sorts after: higher rank first, keys break ties. */
export function byPlace(a: Place, b: Place): number {
  if (a.rank !== b.rank) return b.rank - a.rank;
  if (a.did !== b.did) return a.did < b.did ? 1 : -1;
  return a.rkey === b.rkey ? 0 : a.rkey < b.rkey ? 1 : -1;
}

/**
 * One page out of two already-sorted streams: everyone, and the people the reader follows
 * (their ranks already carry the follow head start). Each stream was read one item past
 * the page size. A stream that has more to give can only vouch for the order down to the
 * last item it handed over, so nothing below that point is shown yet: it comes next page.
 */
export function mergeFeeds<T>(
  everyone: Array<Placed<T>>,
  followed: Array<Placed<T>>,
  opts: { limit: number; everyoneMore: boolean; followedMore: boolean; isFollowed: (did: string) => boolean },
): { items: Array<Placed<T>>; next: string | null } {
  const floors: Place[] = [];
  const lastEveryone = everyone[everyone.length - 1];
  const lastFollowed = followed[followed.length - 1];
  if (opts.everyoneMore && lastEveryone) floors.push(lastEveryone);
  if (opts.followedMore && lastFollowed) floors.push(lastFollowed);
  const floor = floors.sort(byPlace)[0] ?? null;
  // Followed people come from their own stream, with the head start: drop their plain copy.
  const merged = [...everyone.filter((p) => !opts.isFollowed(p.did)), ...followed].sort(byPlace);
  const safe = floor ? merged.filter((p) => byPlace(p, floor) <= 0) : merged;
  const items = safe.slice(0, opts.limit);
  const last = items[items.length - 1] ?? floor;
  const more = opts.everyoneMore || opts.followedMore || merged.length > items.length;
  return { items, next: more && last ? cursorOf(last) : null };
}
