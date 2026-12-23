// The index of entry records: reads for the app, writes from our own saves and
// from the network indexer. The records themselves live in people's repositories.
import { and, desc, eq, inArray, sql, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import type { EntryRecord, Status } from './lexicon';
import { findTitleByKey, summarize } from './titles';
import type { TitleSummary } from './titles';

const { entry, title, titleName, actor } = schema;

export type EntryView = {
  status: Status;
  progress: number;
  score: number | null;
  review: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
export type LibraryItem = { title: TitleSummary; entry: EntryView };
export type FeedItem = LibraryItem & { actor: { did: string; handle: string | null; displayName: string | null; avatarUrl: string | null } };

type EntryRow = typeof entry.$inferSelect;
const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);
export const viewOf = (row: EntryRow): EntryView => ({
  status: row.status,
  progress: row.progress,
  score: row.score,
  review: row.review,
  startedAt: iso(row.startedAt),
  finishedAt: iso(row.finishedAt),
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

export type Profile = { handle?: string | null; displayName?: string | null; avatarUrl?: string | null };

/** Saves what we know about a person. Fields left out keep their stored value. */
export async function upsertActor(db: Db, did: string, profile: Profile = {}): Promise<void> {
  const set = {
    ...(profile.handle !== undefined ? { handle: profile.handle } : {}),
    ...(profile.displayName !== undefined ? { displayName: profile.displayName } : {}),
    ...(profile.avatarUrl !== undefined ? { avatarUrl: profile.avatarUrl } : {}),
    updatedAt: new Date(),
  };
  await db.insert(actor).values({ did, handle: profile.handle ?? null, displayName: profile.displayName ?? null, avatarUrl: profile.avatarUrl ?? null }).onConflictDoUpdate({ target: actor.did, set });
}

export async function getActor(db: Db, did: string) {
  const [row] = await db.select().from(actor).where(eq(actor.did, did));
  return row ?? null;
}

/**
 * Stores a validated record in the index. Returns false when the record cannot
 * be used: its key does not match its subject, or the title is not in the catalog.
 */
export async function indexEntry(db: Db, did: string, rkey: string, record: EntryRecord, cid: string | null): Promise<boolean> {
  if (record.subject.key !== rkey) return false;
  const titleRow = await findTitleByKey(db, rkey);
  if (!titleRow) return false;
  const values = {
    did,
    rkey,
    titleId: titleRow.id,
    status: record.status,
    progress: Math.min(record.progress, 1_000_000),
    score: record.score ?? null,
    review: record.review ?? null,
    startedAt: record.startedAt ? new Date(record.startedAt) : null,
    finishedAt: record.finishedAt ? new Date(record.finishedAt) : null,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
    cid,
    indexedAt: new Date(),
  };
  const { did: _d, rkey: _r, ...set } = values;
  await db.insert(entry).values(values).onConflictDoUpdate({ target: [entry.did, entry.rkey], set });
  return true;
}

export async function unindexEntry(db: Db, did: string, rkey: string): Promise<void> {
  await db.delete(entry).where(and(eq(entry.did, did), eq(entry.rkey, rkey)));
}

export async function getEntryRow(db: Db, did: string, titleId: number): Promise<EntryRow | null> {
  const [row] = await db.select().from(entry).where(and(eq(entry.did, did), eq(entry.titleId, titleId)));
  return row ?? null;
}

async function nativeNames(db: Db, ids: number[]) {
  const out = new Map<number, Array<{ text: string; lang: string | null; kind: string }>>();
  if (ids.length === 0) return out;
  const rows = await db.select({ titleId: titleName.titleId, text: titleName.text, lang: titleName.lang, kind: titleName.kind }).from(titleName).where(and(inArray(titleName.titleId, ids), eq(titleName.kind, 'native')));
  for (const r of rows) {
    const list = out.get(r.titleId);
    if (list) list.push(r);
    else out.set(r.titleId, [r]);
  }
  return out;
}

/** One person's whole library, most recently changed first. `publicView` leaves adult titles out, for showing to other people. */
export async function listLibrary(db: Db, did: string, opts: { publicView?: boolean } = {}): Promise<LibraryItem[]> {
  const rows = await db.select({ entry, title }).from(entry).innerJoin(title, eq(title.id, entry.titleId))
    .where(and(eq(entry.did, did), opts.publicView ? eq(title.nsfw, false) : undefined)).orderBy(desc(entry.updatedAt)).limit(5000);
  const names = await nativeNames(db, rows.map((r) => r.title.id));
  return rows.map((r) => ({ title: summarize(r.title, names.get(r.title.id) ?? []), entry: viewOf(r.entry) }));
}

export type Person = { did: string; handle: string | null; displayName: string | null; avatarUrl: string | null };
const personOf = (row: typeof actor.$inferSelect): Person => ({ did: row.did, handle: row.handle, displayName: row.displayName, avatarUrl: row.avatarUrl });

/** A handle ("name.example") or a DID, as it appears in a profile link. */
export const isPersonRef = (ref: string): boolean => /^[A-Za-z0-9._:%-]{3,300}$/.test(ref);

/** Finds a person we know by handle or DID. Only people who have signed in or been indexed exist here. */
export async function findPerson(db: Db, ref: string): Promise<Person | null> {
  if (!isPersonRef(ref)) return null;
  const [row] = ref.startsWith('did:')
    ? await db.select().from(actor).where(eq(actor.did, ref)).limit(1)
    // A handle can pass from one account to another; the account seen with it most recently is the one that holds it now.
    : await db.select().from(actor).where(sql`lower(${actor.handle}) = lower(${ref})`).orderBy(desc(actor.updatedAt)).limit(1);
  return row ? personOf(row) : null;
}

/** People whose handle or name contains the text. Only people with something in their library. */
export async function searchPeople(db: Db, rawQuery: string, limit = 5): Promise<Person[]> {
  const q = rawQuery.trim().replace(/^@/, '').slice(0, 100);
  if (q.length < 2) return [];
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db.select().from(actor)
    .where(and(sql`(${actor.handle} ilike ${like} or ${actor.displayName} ilike ${like})`, sql`exists (select 1 from entry e where e.did = ${actor.did})`))
    .orderBy(sql`lower(${actor.handle}) = lower(${q}) desc`, actor.handle)
    .limit(Math.min(Math.max(limit, 1), 20));
  return rows.map(personOf);
}

/** Which of these titles the person has, for marking search results. */
export async function statusesFor(db: Db, did: string, titleIds: number[]): Promise<Map<number, Status>> {
  if (titleIds.length === 0) return new Map();
  const rows = await db.select({ titleId: entry.titleId, status: entry.status }).from(entry).where(and(eq(entry.did, did), inArray(entry.titleId, titleIds)));
  return new Map(rows.map((r) => [r.titleId, r.status]));
}

export type FeedPage = { items: FeedItem[]; /** Pass as `before` to get the page after this one. Null at the end. */ next: string | null };

const CURSOR = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\|([^|]{1,200})\|([^|]{1,200})$/;

/**
 * Recent activity from everyone we index, newest first, a page at a time. Adult titles are left out.
 * Everything a person does shows, except an import: of a burst of more than ten entries in one minute, three show.
 */
export async function listFeed(db: Db, opts: { limit?: number; media?: 'anime' | 'manga'; before?: string | null } = {}): Promise<FeedPage> {
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 50);
  const onlyMedia = opts.media ? sql`and t.media = ${opts.media}` : sql``;
  const cursor = opts.before ? CURSOR.exec(opts.before) : null;
  // Whole milliseconds, because that is all a cursor can carry.
  const when = sql`date_trunc('milliseconds', ${entry.updatedAt})`;
  const rows = await db
    .select({ entry, title, actor })
    .from(entry)
    .innerJoin(title, eq(title.id, entry.titleId))
    .leftJoin(actor, eq(actor.did, entry.did))
    .where(and(
      eq(title.nsfw, false),
      opts.media ? eq(title.media, opts.media) : undefined,
      cursor ? sql`(${when}, ${entry.did}, ${entry.rkey}) < (${cursor[1]}::timestamptz, ${cursor[2]}, ${cursor[3]})` : undefined,
      // More than ten entries from one person inside one minute is an import, not someone reading: show three of them.
      sql`(${entry.did}, ${entry.rkey}) in (select did, rkey from (
        select e.did, e.rkey,
               row_number() over (partition by e.did, date_trunc('minute', e.updated_at) order by e.updated_at desc, e.rkey desc) as n,
               count(*) over (partition by e.did, date_trunc('minute', e.updated_at)) as burst
        from entry e join title t on t.id = e.title_id where not t.nsfw ${onlyMedia}) recent where n <= 3 or burst <= 10)`,
    ))
    .orderBy(sql`${when} desc`, desc(entry.did), desc(entry.rkey))
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const names = await nativeNames(db, page.map((r) => r.title.id));
  return {
    items: page.map((r) => ({
      title: summarize(r.title, names.get(r.title.id) ?? []),
      entry: viewOf(r.entry),
      actor: { did: r.entry.did, handle: r.actor?.handle ?? null, displayName: r.actor?.displayName ?? null, avatarUrl: r.actor?.avatarUrl ?? null },
    })),
    next: rows.length > limit && last ? `${last.entry.updatedAt.toISOString()}|${last.entry.did}|${last.entry.rkey}` : null,
  };
}

export type RankedTitle = { title: TitleSummary; readers: number; average: number | null };

/** Titles most people here have in their library, with the average score. */
export async function listPopular(db: Db, limit = 20): Promise<RankedTitle[]> {
  const top = await db
    .select({ titleId: entry.titleId, readers: sql<number>`count(*)::int`, average: sql<number | null>`round(avg(${entry.score})::numeric, 1)::float8` })
    .from(entry)
    .innerJoin(title, eq(title.id, entry.titleId))
    .where(eq(title.nsfw, false))
    .groupBy(entry.titleId)
    .orderBy(sql`count(*) desc`, sql`avg(${entry.score}) desc nulls last`, entry.titleId)
    .limit(Math.min(Math.max(limit, 1), 50));
  if (top.length === 0) return [];
  const ids = top.map((t) => t.titleId);
  const titles = await db.select().from(title).where(inArray(title.id, ids));
  const names = await nativeNames(db, ids);
  const byId = new Map(titles.map((t) => [t.id, t]));
  return top.flatMap((t) => {
    const row = byId.get(t.titleId);
    return row ? [{ title: summarize(row, names.get(row.id) ?? []), readers: t.readers, average: t.average }] : [];
  });
}

/** Titles with the most 10s, the score we call Peak fiction. `readers` is how many people gave it a 10. */
export async function listPeak(db: Db, limit = 10): Promise<RankedTitle[]> {
  const top = await db
    .select({ titleId: entry.titleId, readers: sql<number>`count(*)::int`, average: sql<number | null>`round(avg(${entry.score})::numeric, 1)::float8` })
    .from(entry)
    .innerJoin(title, eq(title.id, entry.titleId))
    .where(and(eq(title.nsfw, false), eq(entry.score, 10)))
    .groupBy(entry.titleId)
    .orderBy(sql`count(*) desc`, sql`max(${entry.updatedAt}) desc`, entry.titleId)
    .limit(Math.min(Math.max(limit, 1), 50));
  if (top.length === 0) return [];
  const ids = top.map((t) => t.titleId);
  const titles = await db.select().from(title).where(inArray(title.id, ids));
  const names = await nativeNames(db, ids);
  const byId = new Map(titles.map((t) => [t.id, t]));
  return top.flatMap((t) => {
    const row = byId.get(t.titleId);
    return row ? [{ title: summarize(row, names.get(row.id) ?? []), readers: t.readers, average: t.average }] : [];
  });
}
