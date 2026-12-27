// Notifications. Three steps, each on its own:
//   1. publish: the catalog import notes that something happened to a title (release_event,
//      or a new title appearing that belongs with others).
//   2. fan out: everyone who follows that title gets one row in `notification`.
//   3. deliver: each row goes out through the channels its owner turned on. The app reads the
//      rows directly; email and push are "senders" plugged in from outside, so adding a channel
//      or changing a provider touches nothing here.
import { sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { summarize } from './titles';
import type { TitleSummary } from './titles';

export const NOTICE_KINDS = ['chapters', 'airing', 'season', 'manga'] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

export type Notice = {
  id: number;
  kind: NoticeKind;
  title: TitleSummary;
  /** The news in a few words: "Chapter 371 is out". */
  headline: string;
  /** Why this person is told: "You are reading it". */
  detail: string;
  at: string;
  read: boolean;
};

/** How far back fan-out looks. Wider than the gap between two runs, so a run that failed loses nothing; a row is only ever made once. */
const LOOK_BACK_DAYS = 3;

/**
 * Step 2. Makes a notification for everyone who follows a title something happened to.
 * Safe to run as often as you like: the same news for the same person is never made twice.
 * Returns how many were made.
 *
 * Who follows what:
 *  - new chapters: people reading the manga or holding it, who are behind the new count;
 *  - started airing: people with the anime on their plan;
 *  - new season: a new anime, coming or airing, that belongs with something in the person's
 *    library (not dropped), and that they do not have yet;
 *  - new manga: the same, for a new manga that is coming out or about to.
 */
export async function fanOut(db: Db, now: Date = new Date()): Promise<number> {
  const since = new Date(now.getTime() - LOOK_BACK_DAYS * 86_400_000).toISOString();
  const made = async (query: ReturnType<typeof sql>): Promise<number> => ((await db.execute(query)) as unknown as unknown[]).length;
  let n = 0;
  n += await made(sql`
    insert into notification (did, kind, title_id, mark)
    select distinct e.did, 'chapters', r.title_id, max(r.to_count)::text
    from release_event r join entry e on e.title_id = r.title_id join title t on t.id = r.title_id
    where r.at > ${since} and r.kind = 'chapters' and t.removed_at is null
      and e.status in ('inProgress', 'onHold') and r.to_count > e.progress
    group by e.did, r.title_id
    on conflict do nothing returning id`);
  n += await made(sql`
    insert into notification (did, kind, title_id)
    select distinct e.did, 'airing', r.title_id
    from release_event r join entry e on e.title_id = r.title_id join title t on t.id = r.title_id
    where r.at > ${since} and r.kind = 'airing' and t.removed_at is null and e.status = 'planned'
    on conflict do nothing returning id`);
  // A new title that belongs with one a person has. The one of theirs changed most recently is given as the reason.
  for (const [kind, media, statuses] of [['season', 'anime', sql`('upcoming', 'ongoing')`], ['manga', 'manga', sql`('upcoming', 'releasing')`]] as const) {
    n += await made(sql`
      insert into notification (did, kind, title_id, because_id)
      select distinct on (e.did, y.id) e.did, ${kind}, y.id, e.title_id
      from title y
      join title_relation r on r.related_id = y.id
      join entry e on e.title_id = r.title_id and e.status <> 'dropped'
      where y.first_seen_at > ${since} and y.media = ${media} and y.status in ${statuses}
        and y.removed_at is null and not y.nsfw
        and not exists (select 1 from entry mine where mine.did = e.did and mine.title_id = y.id)
      order by e.did, y.id, e.updated_at desc
      on conflict do nothing returning id`);
  }
  return n;
}

type Row = { id: number | string; kind: NoticeKind; mark: string; created_at: Date | string; read_at: Date | string | null; because: string | null; relation: string | null; status: string | null; progress: number | null };

/** The words for one piece of news. The same words in the app, in an email and in a push message. */
export function wordsOf(kind: NoticeKind, about: { mark: string; because: string | null; relation: string | null; progress: number | null }): { headline: string; detail: string } {
  if (kind === 'chapters') {
    const at = about.progress ?? 0;
    return { headline: `Chapter ${about.mark} is out`, detail: at === 0 ? 'You have not started it yet' : `You are on chapter ${at}` };
  }
  if (kind === 'airing') return { headline: 'Started airing', detail: 'It is on your plan to watch' };
  const reason = about.because ? `It belongs with ${about.because}, which is in your library` : 'It belongs with a title in your library';
  if (kind === 'season') return { headline: about.relation === 'sequel' ? 'New season announced' : 'New anime announced', detail: reason };
  return { headline: about.relation === 'adaptation' || about.relation === 'source' ? 'The manga is here' : 'New manga', detail: reason };
}

/** A person's notifications, newest first, with how many they have not read. */
export async function listNotices(db: Db, did: string, opts: { limit?: number; before?: number } = {}): Promise<{ items: Notice[]; unread: number; next: number | null }> {
  const limit = Math.min(Math.max(Math.trunc(opts.limit ?? 30), 1), 60);
  const before = opts.before && Number.isSafeInteger(opts.before) && opts.before > 0 ? sql`and n.id < ${opts.before}` : sql``;
  const rows = (await db.execute(sql`
    select n.id, n.kind, n.mark, n.created_at, n.read_at, n.title_id, b.title_main as because,
           (select r.kind from title_relation r where r.title_id = n.because_id and r.related_id = n.title_id limit 1) as relation,
           e.status, e.progress
    from notification n
    join title t on t.id = n.title_id and t.removed_at is null
    left join title b on b.id = n.because_id
    left join entry e on e.did = n.did and e.title_id = n.title_id
    where n.did = ${did} ${before}
    order by n.id desc limit ${limit + 1}`)) as unknown as Array<Row & { title_id: number | string }>;
  const page = rows.slice(0, limit);
  const ids = page.map((r) => Number(r.title_id));
  const titles = ids.length === 0 ? [] : ((await db.query.title.findMany({ where: (t, { inArray }) => inArray(t.id, ids) })));
  const byId = new Map(titles.map((t) => [t.id, t]));
  const items: Notice[] = [];
  for (const r of page) {
    const row = byId.get(Number(r.title_id));
    if (!row) continue;
    items.push({
      id: Number(r.id),
      kind: r.kind,
      title: summarize(row, []),
      ...wordsOf(r.kind, { mark: r.mark, because: r.because, relation: r.relation, progress: r.progress }),
      at: new Date(r.created_at).toISOString(),
      read: r.read_at !== null,
    });
  }
  const last = page[page.length - 1];
  return { items, unread: await unreadCount(db, did), next: rows.length > limit && last ? Number(last.id) : null };
}

export async function unreadCount(db: Db, did: string): Promise<number> {
  const rows = (await db.execute(sql`select count(*)::int as n from notification where did = ${did} and read_at is null`)) as unknown as Array<{ n: number }>;
  return rows[0]?.n ?? 0;
}

/** Marks a person's notifications read: the ones named, or all of them. */
export async function markRead(db: Db, did: string, ids?: number[]): Promise<void> {
  const only = ids && ids.length > 0 ? sql`and id in (${sql.join(ids.slice(0, 200).map((id) => sql`${id}`), sql`, `)})` : sql``;
  await db.execute(sql`update notification set read_at = now() where did = ${did} and read_at is null ${only}`);
}
