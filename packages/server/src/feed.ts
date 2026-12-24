// The activity feed. Two streams, each a walk down an index: everyone, and the people the
// reader follows on Bluesky, who get a head start. See feed-rank.ts for the order itself.
import { Agent } from '@atproto/api';
import type { OAuthSession } from '@atproto/oauth-client-node';
import { and, desc, eq, sql, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { nativeNames, viewOf } from './entries';
import type { FeedItem } from './entries';
import { FOLLOW_BOOST_MS, mergeFeeds, readFeedCursor } from './feed-rank';
import type { Placed } from './feed-rank';
import { summarize } from './titles';

const { entry, title, actor, follow, followSync } = schema;

export type FeedEntry = FeedItem & { /** The reader follows this person on Bluesky. */ following: boolean };
export type FeedPage = { items: FeedEntry[]; /** Pass as `before` to get the page after this one. Null at the end. */ next: string | null };
export type FeedStream = { rows: Array<Placed<FeedItem>>; more: boolean };
export type FeedQuery = { limit?: number; media?: 'anime' | 'manga'; before?: string | null };

const sizeOf = (limit: number | undefined): number => Math.min(Math.max(limit ?? 20, 1), 50);

type Row = { entry: typeof entry.$inferSelect; title: typeof title.$inferSelect; actor: typeof actor.$inferSelect | null };

async function placed(db: Db, rows: Row[], boost: number): Promise<Array<Placed<FeedItem>>> {
  const names = await nativeNames(db, rows.map((r) => r.title.id));
  return rows.map((r) => ({
    rank: r.entry.feedRank + boost,
    did: r.entry.did,
    rkey: r.entry.rkey,
    item: {
      title: summarize(r.title, names.get(r.title.id) ?? []),
      entry: viewOf(r.entry),
      actor: { did: r.entry.did, handle: r.actor?.handle ?? null, displayName: r.actor?.displayName ?? null, avatarUrl: r.actor?.avatarUrl ?? null },
    },
  }));
}

const rows = (db: Db) => db.select({ entry, title, actor }).from(entry).innerJoin(title, eq(title.id, entry.titleId)).leftJoin(actor, eq(actor.did, entry.did));
// Byte order for the keys ("C"): the same order byPlace gives, and the one the feed indexes are built in.
const newestFirst = [desc(entry.feedRank), sql`${entry.did} collate "C" desc`, sql`${entry.rkey} collate "C" desc`] as const;

/** Activity from everyone we index. The same for every reader, so callers may keep a copy. Adult titles are left out. */
export async function everyoneStream(db: Db, q: FeedQuery = {}): Promise<FeedStream> {
  const limit = sizeOf(q.limit);
  const at = readFeedCursor(q.before);
  const found = await rows(db)
    .where(and(
      eq(entry.feedHidden, false),
      eq(title.nsfw, false),
      q.media ? eq(title.media, q.media) : undefined,
      at ? sql`(${entry.feedRank}, ${entry.did} collate "C", ${entry.rkey} collate "C") < (${at.rank}::bigint, ${at.did}, ${at.rkey})` : undefined,
    ))
    .orderBy(...newestFirst)
    .limit(limit + 1);
  return { rows: await placed(db, found, 0), more: found.length > limit };
}

/**
 * Activity from the given people only. Each person's newest few are read from their own
 * slice of the index and then put in order, so the cost follows how many of them are
 * here, not how big the feed is. `boost` is the head start their ranks are given.
 */
export async function followedStream(db: Db, dids: string[], q: FeedQuery & { boost?: number } = {}): Promise<FeedStream> {
  if (dids.length === 0) return { rows: [], more: false };
  const limit = sizeOf(q.limit);
  const boost = q.boost ?? 0;
  const at = readFeedCursor(q.before);
  const people = sql.join(dids.map((d) => sql`${d}`), sql`, `);
  const onlyMedia = q.media ? sql`and t2.media = ${q.media}` : sql``;
  // The cursor is in boosted ranks; the index holds plain ones.
  const after = at ? sql`and (e2.feed_rank, e2.did collate "C", e2.rkey collate "C") < (${at.rank - boost}::bigint, ${at.did}, ${at.rkey})` : sql``;
  const found = await rows(db)
    .where(sql`(${entry.did}, ${entry.rkey}) in (
      select p.did, p.rkey from unnest(array[${people}]::text[]) as who(did)
      cross join lateral (
        select e2.did, e2.rkey from entry e2 join title t2 on t2.id = e2.title_id
        where e2.did = who.did and not e2.feed_hidden and not t2.nsfw ${onlyMedia} ${after}
        order by e2.feed_rank desc, e2.rkey collate "C" desc limit ${limit + 1}) p)`)
    .orderBy(...newestFirst)
    .limit(limit + 1);
  return { rows: await placed(db, found, boost), more: found.length > limit };
}

/** The people this reader follows on Bluesky who have a library here. */
export async function followedHere(db: Db, did: string): Promise<string[]> {
  const found = await db.select({ subject: follow.subject }).from(follow)
    .where(and(eq(follow.did, did), sql`exists (select 1 from entry e2 where e2.did = ${follow.subject})`))
    .limit(1000);
  return found.map((r) => r.subject);
}

/**
 * One page of the feed.
 * - No `following`: everyone, by rank.
 * - With `following`: the same, with those people moved up by the follow head start.
 * - `only: true`: just those people.
 * `everyone` lets a caller pass a copy of the shared stream it already has.
 */
export async function listFeed(db: Db, q: FeedQuery & { following?: string[]; only?: boolean; everyone?: FeedStream } = {}): Promise<FeedPage> {
  const limit = sizeOf(q.limit);
  const following = q.following ?? [];
  const followedSet = new Set(following);
  const [everyone, followed] = await Promise.all([
    q.only ? Promise.resolve<FeedStream>({ rows: [], more: false }) : q.everyone ? Promise.resolve(q.everyone) : everyoneStream(db, q),
    followedStream(db, following, { ...q, boost: q.only ? 0 : FOLLOW_BOOST_MS }),
  ]);
  const page = mergeFeeds(everyone.rows, followed.rows, { limit, everyoneMore: everyone.more, followedMore: followed.more, isFollowed: (did) => followedSet.has(did) });
  return { items: page.items.map((p) => ({ ...p.item, following: followedSet.has(p.did) })), next: page.next };
}

const FOLLOW_COLLECTION = 'app.bsky.graph.follow';
const DID = /^did:[a-z]+:[A-Za-z0-9._:%-]{1,200}$/;
/** How long a copy of someone's follows is trusted before it is read again. */
export const FOLLOWS_FRESH_MS = 6 * 3_600_000;

/** True when this person's Bluesky follows have never been copied, or not for a while. */
export async function followsAreStale(db: Db, did: string, now: Date = new Date()): Promise<boolean> {
  const [row] = await db.select({ syncedAt: followSync.syncedAt }).from(followSync).where(eq(followSync.did, did)).limit(1);
  return !row || now.getTime() - row.syncedAt.getTime() > FOLLOWS_FRESH_MS;
}

/**
 * Copies who a person follows on Bluesky out of their own repository. The records are
 * public and theirs; we only read them, and only to order their feed. Up to 10,000.
 */
export async function syncFollows(db: Db, session: OAuthSession): Promise<number> {
  const agent = new Agent(session);
  const subjects = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < 100; page++) {
    const res = await agent.com.atproto.repo.listRecords({ repo: session.did, collection: FOLLOW_COLLECTION, limit: 100, cursor });
    for (const item of res.data.records) {
      // Untrusted: keep only what looks like an account id.
      const value: unknown = item.value;
      const subject = typeof value === 'object' && value !== null && 'subject' in value ? value.subject : null;
      if (typeof subject === 'string' && DID.test(subject) && subject !== session.did) subjects.add(subject);
    }
    cursor = res.data.cursor;
    if (!cursor || res.data.records.length === 0) break;
  }
  const all = [...subjects];
  await db.transaction(async (tx) => {
    await tx.delete(follow).where(eq(follow.did, session.did));
    for (let i = 0; i < all.length; i += 1000) {
      await tx.insert(follow).values(all.slice(i, i + 1000).map((subject) => ({ did: session.did, subject }))).onConflictDoNothing();
    }
    const stamp = { syncedAt: new Date(), count: all.length };
    await tx.insert(followSync).values({ did: session.did, ...stamp }).onConflictDoUpdate({ target: followSync.did, set: stamp });
  });
  return all.length;
}
