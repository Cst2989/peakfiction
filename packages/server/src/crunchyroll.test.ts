import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crunchyStatus, mergeCrunchy, namesFor, parseCrunchyGroups } from './crunchyroll';

const group = (over: Partial<Parameters<typeof namesFor>[0]> = {}) => ({ series: 'SPY x FAMILY', season: null, seasonNumber: 1, watched: 12, highest: 12, lastWatched: '2026-12-01T10:00:00Z', ...over });

test('a first season goes by the name of the show', () => {
  assert.deepEqual(namesFor(group()), ['spy x family']);
});

test('a later season is never matched to the bare name of the show', () => {
  const names = namesFor(group({ seasonNumber: 2, season: 'Season 2' }));
  assert.deepEqual(names, ['spy x family season 2', 'spy x family 2nd season', 'spy x family 2', 'spy x family part 2']);
});

test('a season with its own name is tried by that name first, without dub labels', () => {
  assert.deepEqual(namesFor(group({ seasonNumber: 3, season: 'Attack on Titan Final Season (English Dub)', series: 'Attack on Titan' }))[0], 'attack on titan final season');
});

test('finished when every episode of an ended show was watched', () => {
  assert.deepEqual(crunchyStatus(group(), 12, true), { status: 'completed', progress: 12 });
});

test('episodes numbered across seasons count by how many were watched', () => {
  assert.deepEqual(crunchyStatus(group({ watched: 5, highest: 17 }), 12, true, new Date('2026-12-20')), { status: 'inProgress', progress: 5 });
});

test('not touched for months is on hold; still airing is never finished', () => {
  assert.equal(crunchyStatus(group({ watched: 4, highest: 4, lastWatched: '2025-01-01T00:00:00Z' }), 12, true, new Date('2026-12-20')).status, 'onHold');
  assert.equal(crunchyStatus(group({ watched: 12, highest: 12 }), 12, false, new Date('2026-12-20')).status, 'inProgress');
});

test('malformed history is dropped, not trusted', () => {
  assert.throws(() => parseCrunchyGroups({}));
  const out = parseCrunchyGroups([{ series: 'A', watched: 3, highest: 3 }, { series: '', watched: 1 }, 'x', { series: 'B', watched: -4, highest: 'many' }, { series: 'C', watched: 1, highest: 1, seasonNumber: 2.5, lastWatched: 'not a date' }]);
  assert.deepEqual(out.map((g) => g.series), ['A', 'C']);
  assert.equal(out[1]?.seasonNumber, null);
  assert.equal(out[1]?.lastWatched, null);
});

test('an entry already in the library only ever moves forward', () => {
  // Same place, or the library is ahead: left alone.
  assert.equal(mergeCrunchy({ status: 'inProgress', progress: 8 }, { status: 'inProgress', progress: 8 }), null);
  assert.equal(mergeCrunchy({ status: 'completed', progress: 12 }, { status: 'onHold', progress: 5 }), null);
  // Crunchyroll saw more: progress moves, the reader's own status stands.
  assert.deepEqual(mergeCrunchy({ status: 'dropped', progress: 3 }, { status: 'onHold', progress: 6 }), { status: 'dropped', progress: 6 });
  assert.deepEqual(mergeCrunchy({ status: 'planned', progress: 0 }, { status: 'inProgress', progress: 4 }), { status: 'inProgress', progress: 4 });
  assert.deepEqual(mergeCrunchy({ status: 'inProgress', progress: 8 }, { status: 'completed', progress: 12 }), { status: 'completed', progress: 12 });
});
