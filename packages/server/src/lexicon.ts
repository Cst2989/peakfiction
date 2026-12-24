// The entry record and its checks. Records come from the network, so nothing
// is trusted until it has passed parseEntryRecord.
import { Lexicons } from '@atproto/lexicon';
import type { LexiconDoc } from '@atproto/lexicon';
import { isValidRecordKey } from '@atproto/syntax';
import entryLexicon from '../../../lexicons/app/peakfiction/entry.json' with { type: 'json' };
import goalLexicon from '../../../lexicons/app/peakfiction/goal.json' with { type: 'json' };
import listLexicon from '../../../lexicons/app/peakfiction/list.json' with { type: 'json' };

export const ENTRY_COLLECTION = 'app.peakfiction.entry';
export const STATUSES = ['inProgress', 'planned', 'completed', 'onHold', 'dropped'] as const;
export type Status = (typeof STATUSES)[number];
export type Media = 'anime' | 'manga';

export type EntryRecord = {
  $type: typeof ENTRY_COLLECTION;
  subject: { key: string; media: Media; title: string; externalIds?: Array<{ site: string; id: string }> };
  status: Status;
  progress: number;
  score?: number;
  review?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  updatedAt: string;
};

const lexicons = new Lexicons([entryLexicon as LexiconDoc, listLexicon as LexiconDoc, goalLexicon as LexiconDoc]);

export const isStatus = (v: unknown): v is Status => typeof v === 'string' && (STATUSES as readonly string[]).includes(v);
export const isMedia = (v: unknown): v is Media => v === 'anime' || v === 'manga';

export class InvalidRecordError extends Error {}

/**
 * Checks a value against the lexicon and returns it typed, or throws
 * InvalidRecordError. Stricter than the lexicon in two places: status and
 * media must be values this version knows.
 */
export function parseEntryRecord(value: unknown): EntryRecord {
  let checked: unknown;
  try {
    checked = lexicons.assertValidRecord(ENTRY_COLLECTION, value);
  } catch (error) {
    throw new InvalidRecordError(error instanceof Error ? error.message : 'Invalid record');
  }
  const record = checked as EntryRecord;
  if (!isStatus(record.status)) throw new InvalidRecordError(`Unknown status: ${String(record.status)}`);
  if (!isMedia(record.subject.media)) throw new InvalidRecordError(`Unknown media: ${String(record.subject.media)}`);
  return record;
}

/** A record key we accept for an entry: a valid atproto key that looks like a catalog key. */
export const isEntryKey = (rkey: string): boolean => isValidRecordKey(rkey) && /^[a-z0-9-]+:.+$/.test(rkey);

export const LIST_COLLECTION = 'app.peakfiction.list';
export type ListRecord = {
  $type: typeof LIST_COLLECTION;
  name: string;
  description?: string;
  /** 'hidden' asks apps not to show the list to others. Anything else, or nothing, is public. */
  visibility?: string;
  items: Array<{ subject: EntryRecord['subject']; note?: string }>;
  createdAt: string;
  updatedAt: string;
};

/** Checks a list record against the lexicon and returns it typed, or throws InvalidRecordError. */
export function parseListRecord(value: unknown): ListRecord {
  let checked: unknown;
  try {
    checked = lexicons.assertValidRecord(LIST_COLLECTION, value);
  } catch (error) {
    throw new InvalidRecordError(error instanceof Error ? error.message : 'Invalid record');
  }
  const record = checked as ListRecord;
  if (record.name.trim() === '') throw new InvalidRecordError('A list needs a name');
  return record;
}

/** List records are keyed by a TID: 13 characters of a fixed alphabet. */
export const isListKey = (rkey: string): boolean => /^[234567a-z]{13}$/.test(rkey);

export const GOAL_COLLECTION = 'app.peakfiction.goal';
export type GoalRecord = { $type?: typeof GOAL_COLLECTION; year: number; anime?: number; manga?: number; createdAt: string; updatedAt: string };

/** Checks a yearly goal record against the lexicon and returns it typed, or throws InvalidRecordError. */
export function parseGoalRecord(value: unknown): GoalRecord {
  try {
    return lexicons.assertValidRecord(GOAL_COLLECTION, value) as GoalRecord;
  } catch (error) {
    throw new InvalidRecordError(error instanceof Error ? error.message : 'Invalid record');
  }
}

/** Goal records are keyed by their year. */
export const isGoalKey = (rkey: string): boolean => /^20\d{2}$/.test(rkey);
