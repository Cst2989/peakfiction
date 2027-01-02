import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startRange } from './search';
import { groupHits, normalizeName } from './search-group';
import type { Hit } from './search-group';

const hit = (id: number, media: 'anime' | 'manga', title: string, names: string[], score = 3, links = 1): Hit => ({
  id, media, format: media === 'anime' ? 'tv' : 'manga', title, year: null, episodes: null, chapters: null, volumes: null, status: 'finished', cover: null, score, links,
  names: names.map((text) => ({ text, lang: text === 'チェンソーマン' ? 'ja' : null, kind: text === 'チェンソーマン' ? 'native' : 'synonym' })),
});

test('names compare without case, accents, width or punctuation', () => {
  assert.equal(normalizeName('Chainsaw-Man!'), normalizeName('chainsaw man'));
  assert.equal(normalizeName('Pokémon'), 'pokemon');
  assert.equal(normalizeName('ＡＢＣ'), 'abc');
  assert.equal(normalizeName('チェンソーマン'), 'チェンソーマン');
});

test('an anime and a manga that share a name become one group, anime first, with the native title', () => {
  const groups = groupHits([
    hit(2, 'manga', 'Chainsaw Man', ['Chainsaw Man', 'チェンソーマン'], 3, 7),
    hit(1, 'anime', 'Chainsaw Man', ['Chainsaw Man', 'CSM'], 3, 9),
    hit(3, 'anime', 'Chainsaw Man Movie: Reze-hen', ['Chainsaw Man Movie: Reze-hen'], 2, 5),
  ]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0]?.entries.map((e) => [e.media, e.id]), [['anime', 1], ['manga', 2]]);
  assert.deepEqual(groups[0]?.nativeTitle, { text: 'チェンソーマン', lang: 'ja' });
  assert.equal(groups[1]?.entries.length, 1);
  assert.ok(!('score' in (groups[0]?.entries[0] ?? {})));
});

test('same name in the same medium stays separate, and very short names never join', () => {
  assert.equal(groupHits([hit(1, 'anime', 'Kanon', ['Kanon']), hit(2, 'anime', 'Kanon', ['Kanon'])]).length, 2);
  assert.equal(groupHits([hit(1, 'anime', 'K', ['K']), hit(2, 'manga', 'K', ['K'])]).length, 2);
});

test('the quick search walks the names from a letter or digit to the next one', () => {
  assert.deepEqual(startRange('Naruto'), { from: 'naruto', to: 'narutp', like: 'naruto%' });
  assert.deepEqual(startRange('one p'), { from: 'one p', to: 'one q', like: 'one p%' });
  // Punctuation and a final z or 9 have no safe "next", so the stretch is cut back and the exact check does the rest.
  assert.deepEqual(startRange('Re:'), { from: 're', to: 'rf', like: 're:%' });
  assert.deepEqual(startRange('jaz'), { from: 'ja', to: 'jb', like: 'jaz%' });
  assert.deepEqual(startRange('50%'), { from: '50', to: '51', like: '50\\%%' });
  // Other scripts, and text with nothing to walk from, use the wider search.
  assert.equal(startRange('進撃'), null);
  assert.equal(startRange('zzz'), null);
});
