import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isEntryKey, parseEntryRecord, InvalidRecordError } from './lexicon';
import { buildRecord, parseEntryInput, InputError } from './library';
import { splitTitleKey } from './titles';

const subject = { key: 'aod:myanimelist:52991', media: 'anime' as const, title: 'Sousou no Frieren' };
const now = new Date('2026-12-21T10:00:00.000Z');

test('input from a client is checked before anything is written', () => {
  assert.deepEqual(parseEntryInput({ status: 'planned' }), { status: 'planned', progress: 0, score: null, review: null });
  assert.deepEqual(parseEntryInput({ status: 'completed', progress: 3, score: 9, review: '  Good.  ' }), { status: 'completed', progress: 3, score: 9, review: 'Good.' });
  for (const bad of [null, [], { status: 'loved' }, { status: 'planned', progress: -1 }, { status: 'planned', progress: 1.5 }, { status: 'planned', score: 11 }, { status: 'planned', score: 0 }, { status: 'planned', review: 5 }, { status: 'planned', review: 'x'.repeat(5001) }]) {
    assert.throws(() => parseEntryInput(bad), InputError);
  }
});

test('completing fills progress and the finish date; progress never passes the total', () => {
  const done = buildRecord(subject, { status: 'completed', progress: 3, score: 10, review: null }, 28, null, now);
  assert.equal(done.progress, 28);
  assert.equal(done.finishedAt, now.toISOString());
  assert.equal(done.startedAt, now.toISOString());
  assert.equal(buildRecord(subject, { status: 'inProgress', progress: 99, score: null, review: null }, 28, null, now).progress, 28);
  assert.equal(buildRecord(subject, { status: 'inProgress', progress: 99, score: null, review: null }, null, null, now).progress, 99);
  const planned = buildRecord(subject, { status: 'planned', progress: 0, score: null, review: null }, 28, null, now);
  assert.equal(planned.startedAt, undefined);
  assert.equal(planned.finishedAt, undefined);
  assert.ok(!('score' in planned) && !('review' in planned));
});

test('editing keeps the original dates and leaving "completed" clears the finish date', () => {
  const previous = { createdAt: '2026-01-01T00:00:00.000Z', startedAt: '2026-01-02T00:00:00.000Z', finishedAt: '2026-02-01T00:00:00.000Z' };
  const again = buildRecord(subject, { status: 'completed', progress: 28, score: 8, review: null }, 28, previous, now);
  assert.equal(again.createdAt, previous.createdAt);
  assert.equal(again.startedAt, previous.startedAt);
  assert.equal(again.finishedAt, previous.finishedAt);
  assert.equal(again.updatedAt, now.toISOString());
  assert.equal(buildRecord(subject, { status: 'onHold', progress: 10, score: null, review: null }, 28, previous, now).finishedAt, undefined);
});

test('a built record passes the lexicon; records from the network that do not are rejected', () => {
  const record = buildRecord({ ...subject, externalIds: [{ site: 'myanimelist', id: '52991' }] }, { status: 'inProgress', progress: 12, score: 9, review: 'Quiet and sad.' }, 28, null, now);
  assert.deepEqual(parseEntryRecord(record), record);
  const bad: unknown[] = [
    { ...record, score: 11 },
    { ...record, score: 7.5 },
    { ...record, progress: -1 },
    { ...record, status: 'obsessed' },
    { ...record, subject: { ...subject, media: 'film' } },
    { ...record, subject: { key: 'x' } },
    { ...record, createdAt: 'yesterday' },
    { ...record, review: 'x'.repeat(60000) },
    { $type: 'app.peakfiction.entry' },
    'not a record',
  ];
  for (const value of bad) assert.throws(() => parseEntryRecord(value), InvalidRecordError);
});

test('imports do not invent dates', () => {
  const imported = buildRecord(subject, { status: 'completed', progress: 28, score: null, review: null }, 28, { createdAt: now.toISOString(), startedAt: null, finishedAt: null }, now, false);
  assert.equal(imported.startedAt, undefined);
  assert.equal(imported.finishedAt, undefined);
  const dated = buildRecord(subject, { status: 'completed', progress: 28, score: null, review: null }, 28, { createdAt: now.toISOString(), startedAt: null, finishedAt: '2024-03-22T00:00:00.000Z' }, now, false);
  assert.equal(dated.finishedAt, '2024-03-22T00:00:00.000Z');
});

test('a title still coming out can be ahead of the catalog', () => {
  const ahead = buildRecord(subject, { status: 'inProgress', progress: 141, score: null, review: null }, 137, null, now, true, false);
  assert.equal(ahead.progress, 141);
  const ended = buildRecord(subject, { status: 'inProgress', progress: 141, score: null, review: null }, 137, null, now, true, true);
  assert.equal(ended.progress, 137);
});

test('record keys and catalog keys', () => {
  assert.ok(isEntryKey('aod:myanimelist:52991'));
  assert.ok(isEntryKey('mangabaka:904'));
  assert.ok(!isEntryKey('3lxyzabc'));
  assert.ok(!isEntryKey('aod:has space'));
  assert.deepEqual(splitTitleKey('aod:myanimelist:52991'), { source: 'aod', sourceKey: 'myanimelist:52991' });
  assert.equal(splitTitleKey('nokey'), null);
});
