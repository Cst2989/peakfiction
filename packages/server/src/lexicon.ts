// The entry record and its checks. Records come from the network, so nothing
// is trusted until it has passed parseEntryRecord.
import { Lexicons } from '@atproto/lexicon';
import type { LexiconDoc } from '@atproto/lexicon';
import { isValidRecordKey } from '@atproto/syntax';
import entryLexicon from '../../../lexicons/app/peakfiction/entry.json' with { type: 'json' };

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

const lexicons = new Lexicons([entryLexicon as LexiconDoc]);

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
