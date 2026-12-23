import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildGoalRecord, parseGoalInput } from './goals';
import { parseJetstreamEvent } from './indexer';
import { InvalidRecordError, isGoalKey, parseGoalRecord } from './lexicon';
import { InputError } from './library';

const now = new Date('2026-12-23T10:00:00.000Z');

test('goal input: empty and zero mean no goal, and bad numbers are refused', () => {
  assert.deepEqual(parseGoalInput({ anime: 24, manga: 0 }), { anime: 24, manga: null });
  assert.deepEqual(parseGoalInput({}), { anime: null, manga: null });
  for (const bad of [null, [], { anime: '24' }, { anime: 1.5 }, { manga: -1 }, { manga: 5001 }]) assert.throws(() => parseGoalInput(bad), InputError);
});

test('the goal record leaves out a side with no goal, keeps its first date, and passes the lexicon', () => {
  const record = parseGoalRecord(buildGoalRecord(2026, { anime: 24, manga: null }, '2026-01-02T00:00:00.000Z', now));
  assert.equal(record.anime, 24);
  assert.equal('manga' in record, false);
  assert.equal(record.createdAt, '2026-01-02T00:00:00.000Z');
  assert.equal(record.updatedAt, now.toISOString());
  for (const bad of [{ ...record, year: 1999 }, { ...record, anime: 0 }, { ...record, anime: 'many' }, { year: 2026 }]) assert.throws(() => parseGoalRecord(bad), InvalidRecordError);
});

test('goal keys are years, and goals from the network are read or ignored', () => {
  assert.equal(isGoalKey('2026'), true);
  assert.equal(isGoalKey('26'), false);
  const event = (rkey: string, record: unknown) => JSON.stringify({ did: 'did:plc:abc', time_us: 5, kind: 'commit', commit: { operation: 'create', collection: 'app.peakfiction.goal', rkey, record, cid: 'c' } });
  const good = buildGoalRecord(2026, { anime: 10, manga: 5 }, null, now);
  assert.equal(parseJetstreamEvent(event('2026', good))?.kind, 'putGoal');
  assert.equal(parseJetstreamEvent(event('self', good)), null);
  assert.equal(parseJetstreamEvent(event('2026', { ...good, anime: -3 })), null);
});
