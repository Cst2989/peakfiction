// The index of entry records: reads for the app, writes from our own saves and
// from the network indexer. The records themselves live in people's repositories.
import { and, desc, eq, inArray, sql, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import type { EntryRecord, Status } from './lexicon';
import { feedRank, markBursts } from './feed-rank';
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
  /** What the last save changed, so the feed can say exactly that. Null for entries saved before this was kept. */
  change: EntryChange | null;
  /** The progress before the last save, when the progress is what changed. */
  changeFrom: number | null;
};
export const ENTRY_CHANGES = ['added', 'status', 'progress', 'score', 'review'] as const;
export type EntryChange = (typeof ENTRY_CHANGES)[number];
type Compared = { status: string; progress: number; score: number | null; review: string | null };
/**
 * What one save changed, said as the one thing a reader would name. `same` means nothing
 * that shows changed: the same record arriving twice (our own save, then the network's copy).
 */
export function changeOf(before: Compared | null, after: Compared): { change: EntryChange; from: number | null } | 'same' {
  if (!before) return { change: 'added', from: null };
  if (before.status !== after.status) return { change: 'status', from: null };
  if ((after.review ?? '') !== (before.review ?? '') && after.review) return { change: 'review', from: null };
  if (before.progress !== after.progress) return { change: 'progress', from: before.progress };
  if (before.score !== after.score && after.score !== null) return { change: 'score', from: null };
  return 'same';
}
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
  change: (ENTRY_CHANGES as readonly string[]).includes(row.lastChange ?? '') ? (row.lastChange as EntryChange) : null,
  changeFrom: row.lastFrom,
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
  const [before] = await db.select().from(entry).where(and(eq(entry.did, did), eq(entry.rkey, rkey)));
  const changed = changeOf(before ?? null, { status: record.status, progress: Math.min(record.progress, 1_000_000), score: record.score ?? null, review: record.review ?? null });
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
    feedRank: feedRank({ status: record.status, progress: record.progress, score: record.score ?? null, review: record.review ?? null, updatedAt: new Date(record.updatedAt) }),
    // A later save of one entry by itself is real activity again; markBursts decides for a batch.
    feedHidden: false,
    lastChange: changed === 'same' ? before?.lastChange ?? null : changed.change,
    lastFrom: changed === 'same' ? before?.lastFrom ?? null : changed.from,
  };
  const { did: _d, rkey: _r, ...set } = values;
  await db.insert(entry).values(values).onConflictDoUpdate({ target: [entry.did, entry.rkey], set });
  await markBursts(db, did, values.updatedAt);
  return true;
}

export async function unindexEntry(db: Db, did: string, rkey: string): Promise<void> {
  await db.delete(entry).where(and(eq(entry.did, did), eq(entry.rkey, rkey)));
}

export async function getEntryRow(db: Db, did: string, titleId: number): Promise<EntryRow | null> {
  const [row] = await db.select().from(entry).where(and(eq(entry.did, did), eq(entry.titleId, titleId)));
  return row ?? null;
}

export async function nativeNames(db: Db, ids: number[]) {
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
export async function listLibrary(db: Db, did: string, opts: { publicView?: boolean; media?: 'anime' | 'manga'; /** Only what they have finished or are on now. */ known?: boolean } = {}): Promise<LibraryItem[]> {
  const rows = await db.select({ entry, title }).from(entry).innerJoin(title, eq(title.id, entry.titleId))
    .where(and(eq(entry.did, did), opts.publicView ? eq(title.nsfw, false) : undefined, opts.media ? eq(title.media, opts.media) : undefined, opts.known ? inArray(entry.status, ['completed', 'inProgress']) : undefined)).orderBy(desc(entry.updatedAt)).limit(5000);
  const names = await nativeNames(db, rows.map((r) => r.title.id));
  return rows.map((r) => ({ title: summarize(r.title, names.get(r.title.id) ?? []), entry: viewOf(r.entry) }));
}

/** How many rows one page of a library holds, at most. */
export const LIBRARY_PAGE = 30;
export type LibraryFacts = { total: number; counts: Record<Status, number>; /** Average of the scores given, to one decimal. */ average: number | null; /** How many were scored 10. */ peaks: number };
export type LibraryPage = { items: LibraryItem[]; /** The offset of the page after this one, or null at the end. */ next: number | null };

/** One page of a library, newest change first. Screens ask for what they show, not for everything. */
export async function libraryPage(db: Db, did: string, opts: { status?: Status; offset?: number; limit?: number; publicView?: boolean } = {}): Promise<LibraryPage> {
  const limit = Math.min(Math.max(Math.trunc(opts.limit ?? LIBRARY_PAGE), 1), 100);
  const offset = Math.min(Math.max(Math.trunc(opts.offset ?? 0), 0), 5000);
  // One more than asked for tells us whether another page follows, without a second count.
  const rows = await db.select({ entry, title }).from(entry).innerJoin(title, eq(title.id, entry.titleId))
    .where(and(eq(entry.did, did), opts.status ? eq(entry.status, opts.status) : undefined, opts.publicView ? eq(title.nsfw, false) : undefined))
    .orderBy(desc(entry.updatedAt), entry.rkey).limit(limit + 1).offset(offset);
  const page = rows.slice(0, limit);
  const names = await nativeNames(db, page.map((r) => r.title.id));
  return { items: page.map((r) => ({ title: summarize(r.title, names.get(r.title.id) ?? []), entry: viewOf(r.entry) })), next: rows.length > limit ? offset + limit : null };
}

/** The numbers shown above a library: how many in each status, the average score and how many Peaks. One query. */
export async function libraryFacts(db: Db, did: string, opts: { publicView?: boolean } = {}): Promise<LibraryFacts> {
  const [row] = await db.select({
    total: sql<number>`count(*)::int`,
    inProgress: sql<number>`count(*) filter (where ${entry.status} = 'inProgress')::int`,
    planned: sql<number>`count(*) filter (where ${entry.status} = 'planned')::int`,
    completed: sql<number>`count(*) filter (where ${entry.status} = 'completed')::int`,
    onHold: sql<number>`count(*) filter (where ${entry.status} = 'onHold')::int`,
    dropped: sql<number>`count(*) filter (where ${entry.status} = 'dropped')::int`,
    average: sql<number | null>`round(avg(${entry.score})::numeric, 1)::float8`,
    peaks: sql<number>`count(*) filter (where ${entry.score} = 10)::int`,
  }).from(entry).innerJoin(title, eq(title.id, entry.titleId)).where(and(eq(entry.did, did), opts.publicView ? eq(title.nsfw, false) : undefined));
  const r = row ?? { total: 0, inProgress: 0, planned: 0, completed: 0, onHold: 0, dropped: 0, average: null, peaks: 0 };
  return { total: r.total, counts: { inProgress: r.inProgress, planned: r.planned, completed: r.completed, onHold: r.onHold, dropped: r.dropped }, average: r.average, peaks: r.peaks };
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

export type Review = { actor: Person; score: number | null; review: string; status: Status; updatedAt: string; /** How many titles the reviewer has, and how many reviews they wrote. */ titles: number; reviews: number };
export type Community = {
  /** How many people have it in their library. */
  people: number;
  inProgress: number;
  ratings: number;
  average: number | null;
  /** How many gave each score: index 0 is a 1, index 9 is a 10. */
  distribution: number[];
  reviewCount: number;
  /** The newest reviews. */
  reviews: Review[];
  /** A few people who have it, for showing faces. */
  faces: Person[];
  /** What the people who have this title most often also have. */
  similar: TitleSummary[];
};

/** What everyone on Peak Fiction made of a title: scores, reviews, who has it, and what else they have. */
export async function getCommunity(db: Db, titleId: number): Promise<Community> {
  const scoreCounts = Array.from({ length: 10 }, (_, i) => sql<number>`count(*) filter (where ${entry.score} = ${i + 1})::int`.as(`s${i + 1}`));
  const [totals] = await db
    .select({
      people: sql<number>`count(*)::int`,
      inProgress: sql<number>`count(*) filter (where ${entry.status} = 'inProgress')::int`,
      ratings: sql<number>`count(${entry.score})::int`,
      average: sql<number | null>`round(avg(${entry.score})::numeric, 2)::float8`,
      reviewCount: sql<number>`count(${entry.review})::int`,
      s1: scoreCounts[0]!, s2: scoreCounts[1]!, s3: scoreCounts[2]!, s4: scoreCounts[3]!, s5: scoreCounts[4]!,
      s6: scoreCounts[5]!, s7: scoreCounts[6]!, s8: scoreCounts[7]!, s9: scoreCounts[8]!, s10: scoreCounts[9]!,
    })
    .from(entry)
    .where(eq(entry.titleId, titleId));
  const t = totals ?? { people: 0, inProgress: 0, ratings: 0, average: null, reviewCount: 0, s1: 0, s2: 0, s3: 0, s4: 0, s5: 0, s6: 0, s7: 0, s8: 0, s9: 0, s10: 0 };
  if (t.people === 0) return { people: 0, inProgress: 0, ratings: 0, average: null, distribution: Array.from({ length: 10 }, () => 0), reviewCount: 0, reviews: [], faces: [], similar: [] };
  const withPeople = await db
    .select({
      entry,
      actor,
      titles: sql<number>`(select count(*)::int from entry x where x.did = ${entry.did})`.as('reviewer_titles'),
      reviews: sql<number>`(select count(x.review)::int from entry x where x.did = ${entry.did})`.as('reviewer_reviews'),
    })
    .from(entry).leftJoin(actor, eq(actor.did, entry.did)).where(eq(entry.titleId, titleId)).orderBy(sql`${entry.review} is null`, desc(entry.updatedAt)).limit(60);
  const person = (r: (typeof withPeople)[number]): Person => ({ did: r.entry.did, handle: r.actor?.handle ?? null, displayName: r.actor?.displayName ?? null, avatarUrl: r.actor?.avatarUrl ?? null });
  // What the same people most often also have, with the title rows in the same query.
  const similarRows = await db
    .select({ row: title })
    .from(title)
    .innerJoin(
      sql`(select e2.title_id, count(*) as together, avg(e2.score) as liked
           from entry e1 join entry e2 on e2.did = e1.did and e2.title_id <> e1.title_id join title t2 on t2.id = e2.title_id
           where e1.title_id = ${titleId} and not t2.nsfw and t2.removed_at is null
           group by e2.title_id order by count(*) desc, avg(e2.score) desc nulls last, e2.title_id limit 8) also`,
      sql`also.title_id = ${title.id}`,
    )
    .orderBy(sql`also.together desc`, sql`also.liked desc nulls last`, title.id);
  // Every other public view leaves adult titles out of a person's library; this one must not name who has them either.
  const [about] = await db.select({ nsfw: title.nsfw }).from(title).where(eq(title.id, titleId));
  const named = about?.nsfw ? [] : withPeople;
  return {
    people: t.people,
    inProgress: t.inProgress,
    ratings: t.ratings,
    average: t.average,
    distribution: [t.s1, t.s2, t.s3, t.s4, t.s5, t.s6, t.s7, t.s8, t.s9, t.s10],
    reviewCount: t.reviewCount,
    reviews: named.filter((r) => r.entry.review).slice(0, 50).map((r) => ({ actor: person(r), score: r.entry.score, review: r.entry.review ?? '', status: r.entry.status, updatedAt: r.entry.updatedAt.toISOString(), titles: r.titles, reviews: r.reviews })),
    faces: named.map(person).filter((p) => p.avatarUrl).slice(0, 5),
    similar: similarRows.map((r) => summarize(r.row, [])),
  };
}

/** One person's entry for one title, for its own shareable page. Null when there is none, or the title is adult. */
export async function getSharedEntry(db: Db, did: string, titleId: number): Promise<{ person: Person; title: TitleSummary; entry: EntryView } | null> {
  const [row] = await db.select({ entry, title, actor }).from(entry).innerJoin(title, eq(title.id, entry.titleId)).leftJoin(actor, eq(actor.did, entry.did))
    .where(and(eq(entry.did, did), eq(entry.titleId, titleId), eq(title.nsfw, false)));
  if (!row) return null;
  return {
    person: { did, handle: row.actor?.handle ?? null, displayName: row.actor?.displayName ?? null, avatarUrl: row.actor?.avatarUrl ?? null },
    title: summarize(row.title, []),
    entry: viewOf(row.entry),
  };
}

export type WeekStats = {
  /** The seven days counted, ending now. */
  since: string;
  /** Titles put into the most libraries in those days. `readers` is how many people added it. */
  mostAdded: RankedTitle[];
  /** Titles scored in those days by at least `minScores` people, the best average first. */
  highestRated: RankedTitle[];
  minScores: number;
};

/** What people here added and scored in the last seven days. Totals only: nobody is named. Adult titles are left out. */
export async function weekStats(db: Db, limit = 10, now = new Date()): Promise<WeekStats> {
  const size = Math.min(Math.max(Math.trunc(limit), 1), 25);
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const from = sql`${since.toISOString()}::timestamptz`;
  const pick = (extra: ReturnType<typeof sql>, order: ReturnType<typeof sql>, having: ReturnType<typeof sql>) => db
    .select({ titleId: entry.titleId, readers: sql<number>`count(*)::int`, average: sql<number | null>`round(avg(${entry.score})::numeric, 1)::float8` })
    .from(entry)
    .innerJoin(title, eq(title.id, entry.titleId))
    .where(and(eq(title.nsfw, false), extra))
    .groupBy(entry.titleId)
    .having(having)
    .orderBy(order, sql`count(*) desc`, entry.titleId)
    .limit(size);
  // With few people a single 10 would top the list, so a title needs two scores once anything has two.
  const added = await pick(sql`${entry.createdAt} >= ${from}`, sql`count(*) desc`, sql`true`);
  let minScores = 2;
  let rated = await pick(sql`${entry.score} is not null and ${entry.updatedAt} >= ${from}`, sql`avg(${entry.score}) desc`, sql`count(*) >= 2`);
  if (rated.length === 0) {
    minScores = 1;
    rated = await pick(sql`${entry.score} is not null and ${entry.updatedAt} >= ${from}`, sql`avg(${entry.score}) desc`, sql`true`);
  }
  const ids = [...new Set([...added, ...rated].map((t) => t.titleId))];
  const rows = ids.length ? await db.select().from(title).where(inArray(title.id, ids)) : [];
  const names = await nativeNames(db, ids);
  const byId = new Map(rows.map((t) => [t.id, t]));
  const shape = (top: typeof added): RankedTitle[] => top.flatMap((t) => {
    const row = byId.get(t.titleId);
    return row ? [{ title: summarize(row, names.get(row.id) ?? []), readers: t.readers, average: t.average }] : [];
  });
  return { since: since.toISOString(), mostAdded: shape(added), highestRated: shape(rated), minScores };
}

/** What people here scored one title: how many have it, how many scored it, and the average out of 10. */
export async function peakScore(db: Db, titleId: number): Promise<{ people: number; ratings: number; average: number | null }> {
  const [row] = await db
    .select({ people: sql<number>`count(*)::int`, ratings: sql<number>`count(${entry.score})::int`, average: sql<number | null>`round(avg(${entry.score})::numeric, 2)::float8` })
    .from(entry).where(eq(entry.titleId, titleId));
  return row ?? { people: 0, ratings: 0, average: null };
}
