import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseNetflixCsv } from './netflix';

test('episodes are counted per show and season, films stand alone', () => {
  const out = parseNetflixCsv([
    'Title,Date',
    '"Naruto: Season 1: Enter: Naruto Uzumaki!","25/12/26"',
    '"Naruto: Season 1: My Name is Konohamaru!","24/12/26"',
    '"Naruto: Season 1: Enter: Naruto Uzumaki!","01/11/26"',
    '"Naruto: Season 2: A New Chapter","13/01/26"',
    '"Cyberpunk: Edgerunners: Let You Down","02/03/25"',
    '"Cyberpunk: Edgerunners: Like A Boy","03/03/25"',
    '"A Silent Voice: The Movie","05/05/24"',
    '"He said ""hello"", then left","05/05/24"',
  ].join('\n'));
  const by = (s: string, n = 1) => out.find((g) => g.series === s && g.seasonNumber === n);
  assert.deepEqual(by('Naruto'), { series: 'Naruto', season: null, seasonNumber: 1, watched: 2, highest: 2, lastWatched: '2026-12-25T00:00:00.000Z' });
  assert.equal(by('Naruto', 2)?.watched, 1);
  assert.equal(by('Cyberpunk: Edgerunners')?.watched, 2);
  assert.equal(by('A Silent Voice: The Movie')?.watched, 1);
  assert.ok(by('He said "hello", then left'));
});

test('the date order follows the whole file', () => {
  const us = parseNetflixCsv('Title,Date\n"A","12/25/26"\n"B","1/2/26"');
  assert.equal(us.find((g) => g.series === 'B')?.lastWatched, '2026-01-02T00:00:00.000Z');
  const eu = parseNetflixCsv('Title,Date\n"A","25/12/26"\n"B","1/2/26"');
  assert.equal(eu.find((g) => g.series === 'B')?.lastWatched, '2026-02-01T00:00:00.000Z');
});

test('a file that is not the viewing activity is refused', () => {
  assert.throws(() => parseNetflixCsv('hello'));
  assert.throws(() => parseNetflixCsv(''));
});
