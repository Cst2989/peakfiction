// Lists: named, ordered groups of titles. Like entries, a list is a record in the
// person's own repository; the tables here are only an index of those records.
import { Agent } from '@atproto/api';
import type { OAuthSession } from '@atproto/oauth-client-node';
import { and, asc, desc, eq, inArray, schema, sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { InputError, NotFoundError } from './library';
import { LIST_COLLECTION, isListKey, parseListRecord } from './lexicon';
import type { EntryRecord, ListRecord } from './lexicon';
import { splitTitleKey, summarize, titleKey } from './titles';
import type { TitleSummary } from './titles';

const { list, listItem, title, titleExternalId, actor } = schema;

export const MAX_LIST_ITEMS = 500;
const SHARED_SITES = ['myanimelist', 'anilist', 'kitsu', 'mangabaka', 'anidb', 'mangaupdates'];

export type ListSummary = { rkey: string; name: string; description: string | null; /** Not shown to anyone but its owner. */ hidden: boolean; count: number; /** Covers of the first few titles. */ covers: Array<string | null>; updatedAt: string };
export type ListDetail = {
  rkey: string;
  name: string;
  description: string | null;
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
  owner: { did: string; handle: string | null; displayName: string | null; avatarUrl: string | null };
  items: TitleSummary[];
  /** What the owner wrote beside a title, by title id. Titles without a note are not in it. */
  notes: Record<number, string>;
};
export type ListInput = { name: string; description: string | null; hidden: boolean; titleIds: number[]; /** A line beside a title, by title id. Left out: the notes there are kept. */ notes?: Record<number, string> };
export const MAX_NOTE = 300;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks what a client sent. Fields left out keep the value in `current`. Throws InputError with a message fit to show. */
export function parseListInput(body: unknown, current?: ListInput): ListInput {
  if (!isObject(body)) throw new InputError('Expected an object');
  const name = body.name === undefined && current ? current.name : typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (name === '') throw new InputError('Give the list a name');
  if ([...name].length > 100) throw new InputError('The name is longer than 100 characters');
  const rawDescription = body.description === undefined && current ? current.description : body.description;
  if (rawDescription !== null && rawDescription !== undefined && typeof rawDescription !== 'string') throw new InputError('The description must be text');
  const description = typeof rawDescription === 'string' ? rawDescription.trim() : '';
  if ([...description].length > 1000) throw new InputError('The description is longer than 1,000 characters');
  const rawIds = body.titleIds === undefined ? (current?.titleIds ?? []) : body.titleIds;
  if (!Array.isArray(rawIds) || !rawIds.every((id) => typeof id === 'number' && Number.isSafeInteger(id) && id > 0)) throw new InputError('titleIds must be a list of title ids');
  const titleIds = [...new Set(rawIds as number[])];
  if (titleIds.length > MAX_LIST_ITEMS) throw new InputError(`A list holds at most ${MAX_LIST_ITEMS} titles`);
  if (body.hidden !== undefined && typeof body.hidden !== 'boolean') throw new InputError('hidden must be true or false');
  const hidden = typeof body.hidden === 'boolean' ? body.hidden : (current?.hidden ?? false);
  // Notes are kept for the titles still on the list; ones sent replace what was there, and an empty one removes it.
  const notes: Record<number, string> = {};
  for (const id of titleIds) { const kept = current?.notes?.[id]; if (kept) notes[id] = kept; }
  if (body.notes !== undefined) {
    if (!isObject(body.notes)) throw new InputError('notes must be an object of title id to text');
    for (const [key, value] of Object.entries(body.notes)) {
      const id = Number(key);
      if (!titleIds.includes(id)) continue;
      if (typeof value !== 'string') throw new InputError('A note must be text');
      const note = value.trim();
      if ([...note].length > MAX_NOTE) throw new InputError(`A note is longer than ${MAX_NOTE} characters`);
      if (note === '') delete notes[id]; else notes[id] = note;
    }
  }
  return { name, description: description === '' ? null : description, hidden, titleIds, notes };
}

/** What a record says about each title, for many titles in two queries. Titles that do not exist are left out. */
async function subjectsFor(db: Db, ids: number[]): Promise<Map<number, EntryRecord['subject']>> {
  const out = new Map<number, EntryRecord['subject']>();
  if (ids.length === 0) return out;
  const rows = await db.select().from(title).where(and(inArray(title.id, ids), sql`${title.removedAt} is null`));
  const links = await db.select().from(titleExternalId).where(and(inArray(titleExternalId.titleId, ids), inArray(titleExternalId.site, SHARED_SITES))).orderBy(asc(titleExternalId.site));
  const bySite = new Map<number, Array<{ site: string; id: string }>>();
  for (const l of links) bySite.set(l.titleId, [...(bySite.get(l.titleId) ?? []), { site: l.site, id: l.externalId }]);
  for (const row of rows) {
    const externalIds = (bySite.get(row.id) ?? []).slice(0, 16);
    out.set(row.id, { key: titleKey(row), media: row.media, title: row.titleMain, ...(externalIds.length ? { externalIds } : {}) });
  }
  return out;
}

/** Builds the record to store. Pure. Titles keep the order they were given in. */
export function buildListRecord(input: ListInput, subjects: ReadonlyMap<number, EntryRecord['subject']>, createdAt: string | null, now: Date): ListRecord {
  const stamp = now.toISOString();
  return {
    $type: LIST_COLLECTION,
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    ...(input.hidden ? { visibility: 'hidden' } : {}),
    items: input.titleIds.flatMap((id) => {
      const subject = subjects.get(id);
      const note = input.notes?.[id];
      return subject ? [{ subject, ...(note ? { note } : {}) }] : [];
    }),
    createdAt: createdAt ?? stamp,
    updatedAt: stamp,
  };
}

/** Stores a validated list record in the index, replacing what was there. Titles we do not have are skipped. */
export async function indexList(db: Db, did: string, rkey: string, record: ListRecord, cid: string | null): Promise<void> {
  const keys = record.items.map((i) => splitTitleKey(i.subject.key)).filter((k): k is { source: string; sourceKey: string } => k !== null);
  const idOf = new Map<string, number>();
  for (let i = 0; i < keys.length; i += 250) {
    const part = keys.slice(i, i + 250);
    const rows = await db.select({ id: title.id, source: title.primarySource, sourceKey: title.sourceKey }).from(title)
      .where(sql`(${title.primarySource}, ${title.sourceKey}) in (${sql.join(part.map((k) => sql`(${k.source}, ${k.sourceKey})`), sql`, `)})`);
    for (const r of rows) idOf.set(`${r.source}:${r.sourceKey}`, r.id);
  }
  const seen = new Set<number>();
  const items: Array<{ did: string; rkey: string; position: number; titleId: number; note: string | null }> = [];
  for (const item of record.items) {
    const titleId = idOf.get(item.subject.key);
    if (titleId === undefined || seen.has(titleId)) continue;
    seen.add(titleId);
    items.push({ did, rkey, position: items.length, titleId, note: item.note ?? null });
  }
  const values = { did, rkey, name: record.name, description: record.description ?? null, hidden: record.visibility === 'hidden', createdAt: new Date(record.createdAt), updatedAt: new Date(record.updatedAt), cid, indexedAt: new Date() };
  const { did: _d, rkey: _r, ...set } = values;
  await db.transaction(async (tx) => {
    await tx.insert(list).values(values).onConflictDoUpdate({ target: [list.did, list.rkey], set });
    await tx.delete(listItem).where(and(eq(listItem.did, did), eq(listItem.rkey, rkey)));
    for (let i = 0; i < items.length; i += 250) await tx.insert(listItem).values(items.slice(i, i + 250));
  });
}

export async function unindexList(db: Db, did: string, rkey: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(listItem).where(and(eq(listItem.did, did), eq(listItem.rkey, rkey)));
    await tx.delete(list).where(and(eq(list.did, did), eq(list.rkey, rkey)));
  });
}

/** A person's lists, most recently changed first. `publicView` counts and shows no adult titles. */
export async function listListsOf(db: Db, did: string, opts: { publicView?: boolean } = {}): Promise<ListSummary[]> {
  const rows = await db.select().from(list).where(and(eq(list.did, did), opts.publicView ? eq(list.hidden, false) : undefined)).orderBy(desc(list.updatedAt)).limit(200);
  if (rows.length === 0) return [];
  const items = await db.select({ rkey: listItem.rkey, position: listItem.position, cover: title.coverUrl, row: title }).from(listItem)
    .innerJoin(title, eq(title.id, listItem.titleId))
    .where(and(eq(listItem.did, did), opts.publicView ? eq(title.nsfw, false) : undefined))
    .orderBy(asc(listItem.position));
  const byList = new Map<string, Array<string | null>>();
  for (const i of items) byList.set(i.rkey, [...(byList.get(i.rkey) ?? []), summarize(i.row, []).cover]);
  return rows.map((r) => {
    const covers = byList.get(r.rkey) ?? [];
    return { rkey: r.rkey, name: r.name, description: r.description, hidden: r.hidden, count: covers.length, covers: covers.slice(0, 4), updatedAt: r.updatedAt.toISOString() };
  });
}

/** Which of a person's lists hold this title. */
export async function listsHolding(db: Db, did: string, titleId: number): Promise<string[]> {
  const rows = await db.select({ rkey: listItem.rkey }).from(listItem).where(and(eq(listItem.did, did), eq(listItem.titleId, titleId)));
  return rows.map((r) => r.rkey);
}

/** One list with its titles in order, or null. `publicView` leaves adult titles out. */
export async function getList(db: Db, did: string, rkey: string, opts: { publicView?: boolean } = {}): Promise<ListDetail | null> {
  if (!isListKey(rkey)) return null;
  const [row] = await db.select({ list, actor }).from(list).leftJoin(actor, eq(actor.did, list.did)).where(and(eq(list.did, did), eq(list.rkey, rkey)));
  // A hidden list does not exist as far as anyone but its owner is concerned.
  if (!row || (opts.publicView && row.list.hidden)) return null;
  const items = await db.select({ row: title, note: listItem.note }).from(listItem).innerJoin(title, eq(title.id, listItem.titleId))
    .where(and(eq(listItem.did, did), eq(listItem.rkey, rkey), opts.publicView ? eq(title.nsfw, false) : undefined))
    .orderBy(asc(listItem.position));
  return {
    rkey,
    name: row.list.name,
    description: row.list.description,
    hidden: row.list.hidden,
    createdAt: row.list.createdAt.toISOString(),
    updatedAt: row.list.updatedAt.toISOString(),
    owner: { did, handle: row.actor?.handle ?? null, displayName: row.actor?.displayName ?? null, avatarUrl: row.actor?.avatarUrl ?? null },
    items: items.map((i) => summarize(i.row, [])),
    notes: Object.fromEntries(items.flatMap((i) => (i.note ? [[i.row.id, i.note]] : []))),
  };
}

/** Thrown when the person's sign-in predates lists and does not allow writing them. */
export class NeedsNewSignInError extends Error {}

/** The repository refusing a write for lack of permission means the sign-in is older than lists. */
export async function writing<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const status = isObject(error) && typeof error.status === 'number' ? error.status : 0;
    const text = error instanceof Error ? error.message : '';
    if (status === 401 || status === 403 || /scope|permission|not allowed|forbidden/i.test(text)) throw new NeedsNewSignInError('Sign out and sign in again. Lists and yearly goals are new, and your sign-in is from before them.');
    throw error;
  }
}

export async function createList(db: Db, session: OAuthSession, input: ListInput, now = new Date()): Promise<ListDetail> {
  const did = session.did;
  const record = parseListRecord(buildListRecord(input, await subjectsFor(db, input.titleIds), null, now));
  const res = await writing(() => new Agent(session).com.atproto.repo.createRecord({ repo: did, collection: LIST_COLLECTION, record }));
  const rkey = res.data.uri.split('/').pop() ?? '';
  if (!isListKey(rkey)) throw new Error('The repository gave the list a key we do not understand');
  await indexList(db, did, rkey, record, res.data.cid);
  const saved = await getList(db, did, rkey);
  if (!saved) throw new Error('List was written but could not be read back');
  return saved;
}

/** Changes a list. `change` gets the list as it is and returns it as it should be. */
export async function updateList(db: Db, session: OAuthSession, rkey: string, change: (current: ListInput) => ListInput, now = new Date()): Promise<ListDetail> {
  const did = session.did;
  const current = await getList(db, did, rkey);
  if (!current) throw new NotFoundError('No such list');
  const input = change({ name: current.name, description: current.description, hidden: current.hidden, titleIds: current.items.map((i) => i.id), notes: current.notes });
  // A change that does not speak of notes keeps them, for the titles still on the list.
  if (input.notes === undefined) input.notes = Object.fromEntries(input.titleIds.flatMap((id) => (current.notes[id] ? [[id, current.notes[id]]] : [])));
  if (input.titleIds.length > MAX_LIST_ITEMS) throw new InputError(`A list holds at most ${MAX_LIST_ITEMS} titles`);
  const record = parseListRecord(buildListRecord(input, await subjectsFor(db, input.titleIds), current.createdAt, now));
  const res = await writing(() => new Agent(session).com.atproto.repo.putRecord({ repo: did, collection: LIST_COLLECTION, rkey, record }));
  await indexList(db, did, rkey, record, res.data.cid);
  const saved = await getList(db, did, rkey);
  if (!saved) throw new Error('List was written but could not be read back');
  return saved;
}

export async function deleteList(db: Db, session: OAuthSession, rkey: string): Promise<void> {
  if (!isListKey(rkey)) throw new NotFoundError('No such list');
  await writing(() => new Agent(session).com.atproto.repo.deleteRecord({ repo: session.did, collection: LIST_COLLECTION, rkey }));
  await unindexList(db, session.did, rkey);
}

/** A list as the feed shows it: whose it is and what is on it. */
export type FeedList = { owner: ListDetail['owner']; list: ListSummary; /** The reader follows its owner on Bluesky. */ following: boolean };

const FEED_LIST_MIN = 3;
const FEED_LIST_DAYS = 30;

/**
 * Public lists made or changed lately, newest first, for the feed. A list needs at least
 * three titles to show: a name with one title under it is not worth anyone's attention.
 * With `only`, just lists by people in `following`.
 */
const FEED_LISTS_PER_PERSON = 2;
export async function recentLists(db: Db, opts: { following?: string[]; only?: boolean; limit?: number } = {}): Promise<FeedList[]> {
  const following = opts.following ?? [];
  if (opts.only && following.length === 0) return [];
  const since = new Date(Date.now() - FEED_LIST_DAYS * 86_400_000);
  const found = await db.select({ list, actor }).from(list).leftJoin(actor, eq(actor.did, list.did))
    .where(and(eq(list.hidden, false), sql`${list.updatedAt} > ${since.toISOString()}`, opts.only ? inArray(list.did, following) : undefined,
      sql`(select count(*) from list_item i join title t on t.id = i.title_id where i.did = "list"."did" and i.rkey = "list"."rkey" and not t.nsfw) >= ${FEED_LIST_MIN}`))
    .orderBy(desc(list.updatedAt)).limit(Math.min(opts.limit ?? 20, 40));
  if (found.length === 0) return [];
  // One person making many lists must not fill the feed: their two newest are enough.
  const perOwner = new Map<string, number>();
  const rows = found.filter((r) => {
    const n = (perOwner.get(r.list.did) ?? 0) + 1;
    perOwner.set(r.list.did, n);
    return n <= FEED_LISTS_PER_PERSON;
  });
  const items = await db.select({ did: listItem.did, rkey: listItem.rkey, row: title }).from(listItem).innerJoin(title, eq(title.id, listItem.titleId))
    .where(and(sql`(${listItem.did}, ${listItem.rkey}) in (${sql.join(rows.map((r) => sql`(${r.list.did}, ${r.list.rkey})`), sql`, `)})`, eq(title.nsfw, false)))
    .orderBy(asc(listItem.position));
  const covers = new Map<string, Array<string | null>>();
  for (const i of items) covers.set(`${i.did}/${i.rkey}`, [...(covers.get(`${i.did}/${i.rkey}`) ?? []), summarize(i.row, []).cover]);
  const followed = new Set(following);
  return rows.map((r) => {
    const all = covers.get(`${r.list.did}/${r.list.rkey}`) ?? [];
    return {
      owner: { did: r.list.did, handle: r.actor?.handle ?? null, displayName: r.actor?.displayName ?? null, avatarUrl: r.actor?.avatarUrl ?? null },
      list: { rkey: r.list.rkey, name: r.list.name, description: r.list.description, hidden: false, count: all.length, covers: all.slice(0, 4), updatedAt: r.list.updatedAt.toISOString() },
      following: followed.has(r.list.did),
    };
  });
}
