// Saving and removing entries. Every write goes to the person's own repository
// first; the index is updated only after the repository accepted it.
import { Agent } from '@atproto/api';
import type { OAuthSession } from '@atproto/oauth-client-node';
import { and, eq, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { getEntryRow, indexEntry, unindexEntry, viewOf } from './entries';
import type { EntryView } from './entries';
import { ENTRY_COLLECTION, isStatus, parseEntryRecord } from './lexicon';
import type { EntryRecord, Status } from './lexicon';
import { externalIdsOf, getTitleRow, titleKey, isEnded } from './titles';

export type EntryInput = { status: Status; progress: number; score: number | null; review: string | null };
export class InputError extends Error {}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks what a client sent. Throws InputError with a message fit to show. */
export function parseEntryInput(body: unknown): EntryInput {
  if (!isObject(body)) throw new InputError('Expected an object');
  const { status, progress = 0, score = null, review = null } = body;
  if (!isStatus(status)) throw new InputError('Unknown status');
  if (typeof progress !== 'number' || !Number.isInteger(progress) || progress < 0 || progress > 100_000) throw new InputError('Progress must be a whole number, 0 or more');
  if (score !== null && (typeof score !== 'number' || !Number.isInteger(score) || score < 1 || score > 10)) throw new InputError('Score must be a whole number from 1 to 10');
  if (review !== null && typeof review !== 'string') throw new InputError('Review must be text');
  const text = typeof review === 'string' ? review.trim() : '';
  if ([...text].length > 5000) throw new InputError('Review is longer than 5,000 characters');
  return { status, progress, score, review: text === '' ? null : text };
}

/**
 * Builds the record to store. Pure, so the rules are easy to test:
 * progress never passes the total of a title that has ended (a title still coming
 * out can be ahead of our catalog), completing fills progress and the
 * finish date, and starting fills the start date.
 */
export function buildRecord(
  subject: EntryRecord['subject'],
  input: EntryInput,
  total: number | null,
  previous: Pick<EntryView, 'createdAt' | 'startedAt' | 'finishedAt'> | null,
  now: Date,
  /** False for imports: a date we were not given is left empty, not filled with today. */
  stampDates = true,
  /** False while the title is still coming out: the total is then a count so far, not a limit. */
  totalFinal = true,
): EntryRecord {
  const stamp = now.toISOString();
  let progress = total !== null && totalFinal ? Math.min(input.progress, total) : input.progress;
  if (input.status === 'completed' && total !== null) progress = totalFinal ? total : Math.max(progress, total);
  const startedAt = previous?.startedAt ?? (stampDates && (input.status === 'inProgress' || input.status === 'completed' || progress > 0) ? stamp : undefined);
  const finishedAt = input.status === 'completed' ? (previous?.finishedAt ?? (stampDates ? stamp : undefined)) : undefined;
  return {
    $type: ENTRY_COLLECTION,
    subject,
    status: input.status,
    progress,
    ...(input.score !== null ? { score: input.score } : {}),
    ...(input.review !== null ? { review: input.review } : {}),
    ...(startedAt ? { startedAt } : {}),
    ...(finishedAt ? { finishedAt } : {}),
    createdAt: previous?.createdAt ?? stamp,
    updatedAt: stamp,
  };
}

/** Sites other apps are most likely to know a title by. */
const SHARED_SITES = ['myanimelist', 'anilist', 'kitsu', 'mangabaka', 'anidb', 'mangaupdates'];

export async function subjectFor(db: Db, titleId: number): Promise<{ subject: EntryRecord['subject']; total: number | null; totalFinal: boolean } | null> {
  const row = await getTitleRow(db, titleId);
  if (!row || row.removedAt) return null;
  const externalIds = (await externalIdsOf(db, titleId)).filter((x) => SHARED_SITES.includes(x.site)).slice(0, 16);
  return {
    subject: { key: titleKey(row), media: row.media, title: row.titleMain, ...(externalIds.length ? { externalIds } : {}) },
    total: row.media === 'anime' ? row.episodes : row.chapters,
    totalFinal: isEnded(row.status),
  };
}

export class NotFoundError extends Error {}

export async function saveEntry(db: Db, session: OAuthSession, titleId: number, input: EntryInput, now = new Date()): Promise<EntryView> {
  const did = session.did;
  const found = await subjectFor(db, titleId);
  if (!found) throw new NotFoundError('No such title');
  const previousRow = await getEntryRow(db, did, titleId);
  const record = parseEntryRecord(buildRecord(found.subject, input, found.total, previousRow ? viewOf(previousRow) : null, now, true, found.totalFinal));
  const agent = new Agent(session);
  const res = await agent.com.atproto.repo.putRecord({ repo: did, collection: ENTRY_COLLECTION, rkey: found.subject.key, record });
  await indexEntry(db, did, found.subject.key, record, res.data.cid);
  const saved = await getEntryRow(db, did, titleId);
  if (!saved) throw new Error('Entry was written but could not be read back');
  return viewOf(saved);
}

export async function removeEntry(db: Db, session: OAuthSession, titleId: number): Promise<void> {
  const row = await getTitleRow(db, titleId);
  if (!row) throw new NotFoundError('No such title');
  const rkey = titleKey(row);
  await new Agent(session).com.atproto.repo.deleteRecord({ repo: session.did, collection: ENTRY_COLLECTION, rkey });
  await unindexEntry(db, session.did, rkey);
}

/** Many entries at once, for imports. The repository accepts at most 200 writes per call; we send 100. */
export async function saveMany(db: Db, session: OAuthSession, items: Array<{ titleId: number; input: EntryInput; dates?: { startedAt?: string; finishedAt?: string } }>, now = new Date()): Promise<{ saved: number; failed: number }> {
  const agent = new Agent(session);
  const did = session.did;
  let saved = 0;
  let failed = 0;
  for (let i = 0; i < items.length; i += 100) {
    const writes: Array<{ rkey: string; record: EntryRecord }> = [];
    for (const item of items.slice(i, i + 100)) {
      const found = await subjectFor(db, item.titleId);
      if (!found) {
        failed++;
        continue;
      }
      const previousRow = await getEntryRow(db, did, item.titleId);
      const previous = previousRow ? viewOf(previousRow) : { createdAt: now.toISOString(), startedAt: item.dates?.startedAt ?? null, finishedAt: item.dates?.finishedAt ?? null };
      try {
        writes.push({ rkey: found.subject.key, record: parseEntryRecord(buildRecord(found.subject, item.input, found.total, previous, now, false, found.totalFinal)) });
      } catch {
        failed++;
      }
    }
    if (writes.length === 0) continue;
    const existing = new Set<string>();
    for (const w of writes) if (await findExisting(db, did, w.rkey)) existing.add(w.rkey);
    try {
      await agent.com.atproto.repo.applyWrites({
        repo: did,
        writes: writes.map((w) => ({
          $type: existing.has(w.rkey) ? ('com.atproto.repo.applyWrites#update' as const) : ('com.atproto.repo.applyWrites#create' as const),
          collection: ENTRY_COLLECTION,
          rkey: w.rkey,
          value: w.record,
        })),
      });
      for (const w of writes) await indexEntry(db, did, w.rkey, w.record, null);
      saved += writes.length;
    } catch (error) {
      console.error('bulk save failed', error);
      failed += writes.length;
    }
  }
  return { saved, failed };
}

async function findExisting(db: Db, did: string, rkey: string): Promise<boolean> {
  const [row] = await db.select({ rkey: schema.entry.rkey }).from(schema.entry).where(and(eq(schema.entry.did, did), eq(schema.entry.rkey, rkey)));
  return Boolean(row);
}
