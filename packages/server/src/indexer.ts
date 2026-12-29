// Keeps the index in step with the network. Entries can be written by any app
// (or by ours on another server), so we listen to the public event stream
// (Jetstream) for app.peakfiction.entry and app.peakfiction.list records and index what passes the checks.
import { Agent } from '@atproto/api';
import type { OAuthSession } from '@atproto/oauth-client-node';
import { eq, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { indexEntry, unindexEntry, upsertActor } from './entries';
import { goneAccountOf, heldAccounts, isBlocked, removeAccount } from './moderation';
import { refreshProfile } from './profile';
import { ENTRY_COLLECTION, GOAL_COLLECTION, InvalidRecordError, LIST_COLLECTION, isEntryKey, isGoalKey, isListKey, parseEntryRecord, parseGoalRecord, parseListRecord } from './lexicon';
import type { EntryRecord, GoalRecord, ListRecord } from './lexicon';
import { indexGoal, unindexGoal } from './goals';
import { indexList, unindexList } from './lists';

export type IndexEvent =
  | { kind: 'put'; did: string; rkey: string; record: EntryRecord; cid: string | null; timeUs: number }
  | { kind: 'delete'; did: string; rkey: string; timeUs: number }
  | { kind: 'putList'; did: string; rkey: string; record: ListRecord; cid: string | null; timeUs: number }
  | { kind: 'deleteList'; did: string; rkey: string; timeUs: number }
  | { kind: 'putGoal'; did: string; rkey: string; record: GoalRecord; cid: string | null; timeUs: number }
  | { kind: 'deleteGoal'; did: string; rkey: string; timeUs: number };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Reads one Jetstream message. Returns null for anything that is not a valid
 * entry change: other collections, account events, malformed or invalid records.
 */
export function parseJetstreamEvent(raw: string): IndexEvent | null {
  let msg: unknown;
  try {
    msg = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(msg) || msg.kind !== 'commit' || !isObject(msg.commit)) return null;
  const { did, time_us: timeUs, commit } = msg;
  if (typeof did !== 'string' || !/^did:[a-z]+:[a-zA-Z0-9._:%-]{1,2000}$/.test(did) || typeof timeUs !== 'number') return null;
  if (commit.collection === LIST_COLLECTION) {
    if (typeof commit.rkey !== 'string' || !isListKey(commit.rkey)) return null;
    if (commit.operation === 'delete') return { kind: 'deleteList', did, rkey: commit.rkey, timeUs };
    if (commit.operation !== 'create' && commit.operation !== 'update') return null;
    try {
      return { kind: 'putList', did, rkey: commit.rkey, record: parseListRecord(commit.record), cid: typeof commit.cid === 'string' ? commit.cid : null, timeUs };
    } catch (error) {
      if (error instanceof InvalidRecordError) return null;
      throw error;
    }
  }
  if (commit.collection === GOAL_COLLECTION) {
    if (typeof commit.rkey !== 'string' || !isGoalKey(commit.rkey)) return null;
    if (commit.operation === 'delete') return { kind: 'deleteGoal', did, rkey: commit.rkey, timeUs };
    if (commit.operation !== 'create' && commit.operation !== 'update') return null;
    try {
      return { kind: 'putGoal', did, rkey: commit.rkey, record: parseGoalRecord(commit.record), cid: typeof commit.cid === 'string' ? commit.cid : null, timeUs };
    } catch (error) {
      if (error instanceof InvalidRecordError) return null;
      throw error;
    }
  }
  if (commit.collection !== ENTRY_COLLECTION || typeof commit.rkey !== 'string' || !isEntryKey(commit.rkey)) return null;
  if (commit.operation === 'delete') return { kind: 'delete', did, rkey: commit.rkey, timeUs };
  if (commit.operation !== 'create' && commit.operation !== 'update') return null;
  try {
    const record = parseEntryRecord(commit.record);
    return { kind: 'put', did, rkey: commit.rkey, record, cid: typeof commit.cid === 'string' ? commit.cid : null, timeUs };
  } catch (error) {
    if (error instanceof InvalidRecordError) return null;
    throw error;
  }
}

export async function applyIndexEvent(db: Db, event: IndexEvent): Promise<boolean> {
  if (await isBlocked(db, event.did)) return false;
  if (event.kind === 'deleteGoal') {
    await unindexGoal(db, event.did, event.rkey);
    return true;
  }
  if (event.kind === 'putGoal') {
    await indexGoal(db, event.did, event.rkey, event.record, event.cid);
    await upsertActor(db, event.did);
    return true;
  }
  if (event.kind === 'deleteList') {
    await unindexList(db, event.did, event.rkey);
    return true;
  }
  if (event.kind === 'putList') {
    await indexList(db, event.did, event.rkey, event.record, event.cid);
    await upsertActor(db, event.did);
    return true;
  }
  if (event.kind === 'delete') {
    await unindexEntry(db, event.did, event.rkey);
    return true;
  }
  const indexed = await indexEntry(db, event.did, event.rkey, event.record, event.cid);
  if (indexed) {
    await upsertActor(db, event.did);
    await refreshProfile(db, event.did);
  }
  return indexed;
}

const CURSOR_KEY = 'jetstream_cursor';

export async function readCursor(db: Db): Promise<number | null> {
  const [row] = await db.select().from(schema.workerState).where(eq(schema.workerState.key, CURSOR_KEY));
  const n = row ? Number(row.value) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function writeCursor(db: Db, timeUs: number): Promise<void> {
  const value = String(timeUs);
  await db.insert(schema.workerState).values({ key: CURSOR_KEY, value }).onConflictDoUpdate({ target: schema.workerState.key, set: { value, updatedAt: new Date() } });
}

/**
 * Reads everything a person already has in their repository into the index.
 * Run at sign-in, so a library made elsewhere, or before our index existed, shows up.
 */
export async function syncRepo(db: Db, session: OAuthSession, opts: { /** Stop starting new work after this moment; the indexer brings in the rest. */ deadline?: number } = {}): Promise<{ indexed: number; skipped: number; finished: boolean }> {
  const agent = new Agent(session);
  const late = () => opts.deadline !== undefined && Date.now() > opts.deadline;
  // What we already hold, by version. A record whose version has not changed is not written again:
  // one question for the whole library, not several per entry.
  const held = new Map<string, { cid: string | null; updatedAt: number }>();
  for (const row of await db.select({ rkey: schema.entry.rkey, cid: schema.entry.cid, updatedAt: schema.entry.updatedAt }).from(schema.entry).where(eq(schema.entry.did, session.did))) held.set(row.rkey, { cid: row.cid, updatedAt: row.updatedAt.getTime() });
  // Entries saved in bulk were stored without a version. One saved at the same moment is the same entry.
  const sameMoment = (value: unknown, at: number): boolean => {
    const stamp = typeof value === 'object' && value !== null && 'updatedAt' in value ? value.updatedAt : null;
    return typeof stamp === 'string' && new Date(stamp).getTime() === at;
  };
  const heldLists = new Map<string, string | null>();
  for (const row of await db.select({ rkey: schema.list.rkey, cid: schema.list.cid }).from(schema.list).where(eq(schema.list.did, session.did))) heldLists.set(row.rkey, row.cid);
  let cursor: string | undefined;
  let indexed = 0;
  let skipped = 0;
  for (let page = 0; page < 100; page++) {
    if (late()) return { indexed, skipped, finished: false };
    const res = await agent.com.atproto.repo.listRecords({ repo: session.did, collection: ENTRY_COLLECTION, limit: 100, cursor });
    for (const item of res.data.records) {
      const rkey = item.uri.split('/').pop() ?? '';
      const have = held.get(rkey);
      if (have && (have.cid === item.cid || (have.cid === null && sameMoment(item.value, have.updatedAt)))) {
        indexed++;
        continue;
      }
      if (late()) return { indexed, skipped, finished: false };
      try {
        if (!isEntryKey(rkey)) throw new InvalidRecordError('Bad key');
        if (await indexEntry(db, session.did, rkey, parseEntryRecord(item.value), item.cid)) indexed++;
        else skipped++;
      } catch (error) {
        if (!(error instanceof InvalidRecordError)) throw error;
        skipped++;
      }
    }
    cursor = res.data.cursor;
    if (!cursor || res.data.records.length === 0) break;
  }
  // Their lists too. A repository that has none answers with an empty page.
  let listCursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const res = await agent.com.atproto.repo.listRecords({ repo: session.did, collection: LIST_COLLECTION, limit: 100, cursor: listCursor });
    if (late()) return { indexed, skipped, finished: false };
    for (const item of res.data.records) {
      const rkey = item.uri.split('/').pop() ?? '';
      if (heldLists.has(rkey) && heldLists.get(rkey) === item.cid) continue;
      if (late()) return { indexed, skipped, finished: false };
      try {
        if (!isListKey(rkey)) throw new InvalidRecordError('Bad key');
        await indexList(db, session.did, rkey, parseListRecord(item.value), item.cid);
      } catch (error) {
        if (!(error instanceof InvalidRecordError)) throw error;
        skipped++;
      }
    }
    listCursor = res.data.cursor;
    if (!listCursor || res.data.records.length === 0) break;
  }
  if (late()) return { indexed, skipped, finished: false };
  // And their yearly goals: a handful of records at most.
  const goals = await agent.com.atproto.repo.listRecords({ repo: session.did, collection: GOAL_COLLECTION, limit: 100 });
  for (const item of goals.data.records) {
    const rkey = item.uri.split('/').pop() ?? '';
    try {
      if (!isGoalKey(rkey)) throw new InvalidRecordError('Bad key');
      await indexGoal(db, session.did, rkey, parseGoalRecord(item.value), item.cid);
    } catch (error) {
      if (!(error instanceof InvalidRecordError)) throw error;
      skipped++;
    }
  }
  return { indexed, skipped, finished: true };
}

const TIME_US = /"time_us":(\d{10,17})/;

/**
 * Reads the event stream from where we stopped, for a fixed time, then stops.
 * For hosts that cannot keep a process running: call it on a schedule.
 * Applying an event twice is harmless, so each run starts a little before the last one ended.
 */
export async function drainJetstream(db: Db, opts: { endpoint?: string; forMs: number }): Promise<{ applied: number; cursor: number | null }> {
  const url = new URL(opts.endpoint || 'wss://jetstream2.us-east.bsky.network/subscribe');
  url.searchParams.set('wantedCollections', ENTRY_COLLECTION);
  url.searchParams.append('wantedCollections', LIST_COLLECTION);
  url.searchParams.append('wantedCollections', GOAL_COLLECTION);
  const start = await readCursor(db);
  if (start) url.searchParams.set('cursor', String(start - 5_000_000));
  // How far the stream has been read, counting events that are not ours. The stream also carries
  // every account's handle and status changes; if only our own events moved the cursor, a quiet
  // spell would leave it far behind, and each run would replay the same old stretch and never finish.
  let read = start;
  let last = start;
  let applied = 0;
  let chain: Promise<void> = Promise.resolve();
  const held = await heldAccounts(db);
  await new Promise<void>((resolve) => {
    const socket = new WebSocket(url);
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      clearTimeout(giveUp);
      resolve();
    };
    const timer = setTimeout(() => socket.close(), opts.forMs);
    // A close that is never answered must not hold the request open until the host kills it.
    const giveUp = setTimeout(end, opts.forMs + 2_000);
    socket.addEventListener('message', (message) => {
      if (over || typeof message.data !== 'string') return;
      const at = TIME_US.exec(message.data);
      // Never past now: a cursor in the future would skip everything until then.
      if (at) read = Math.max(read ?? 0, Math.min(Number(at[1]), Date.now() * 1000));
      // An account deleted or taken down on the network: what we hold of it goes too.
      const gone = goneAccountOf(message.data);
      if (gone) {
        // Only for an account we hold something of: the stream reports every deletion on the network.
        if (held.has(gone)) chain = chain.then(() => removeAccount(db, gone)).then(() => { held.delete(gone); }).catch((error: unknown) => console.error('could not remove account', error));
        return;
      }
      // Most of the stream is other accounts' handle changes: skipped without the cost of reading them fully.
      if (!message.data.includes('"kind":"commit"')) return;
      const event = parseJetstreamEvent(message.data);
      if (!event) return;
      // One at a time, in order, so a later event never lands before an earlier one.
      chain = chain.then(async () => {
        if (await applyIndexEvent(db, event)) { applied++; held.add(event.did); }
        last = Math.max(last ?? 0, event.timeUs);
      }).catch((error: unknown) => console.error('could not index event', error));
    });
    socket.addEventListener('error', () => socket.close());
    socket.addEventListener('close', end);
  });
  // Events of ours still being applied get a few seconds; what is left is read again next run.
  const settled = await Promise.race([chain.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 5_000))]);
  // Everything applied: move to where the stream was read. Otherwise only as far as what was applied.
  const reached = settled ? read : last;
  const cursor = reached && Number.isSafeInteger(reached) ? reached : null;
  if (cursor && cursor !== start) await writeCursor(db, cursor);
  return { applied, cursor };
}
