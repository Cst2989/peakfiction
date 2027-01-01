import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchOf, rank, reasonFor, seriesBase, signalWeight, stageOf, startOf, tasteOf } from './recommend';
import type { Candidate, Liked, TagCounts } from './recommend';

const counts: TagCounts = new Map([
  ['comedy', { anime: 13000, manga: 68000 }],
  ['time travel', { anime: 300, manga: 900 }],
  ['thriller', { anime: 800, manga: 1800 }],
  ['sports', { anime: 700, manga: 700 }],
  ['adapted to anime', { anime: 0, manga: 8000 }],
]);
const liked = (id: number, name: string, score: number | null, tags: string[]): Liked => ({ id, name, score, status: 'completed', tags, weight: signalWeight({ status: 'completed', score }) });
const cand = (id: number, name: string, tags: string[], extra: Partial<Candidate> = {}): Candidate => ({ id, name, tags, popularity: 2000, outside: 8, related: false, ...extra });

test('scores turn into signals: high likes, low dislikes, a drop counts against', () => {
  assert.ok(signalWeight({ status: 'completed', score: 10 }) > signalWeight({ status: 'completed', score: 8 }));
  assert.ok(signalWeight({ status: 'completed', score: 3 }) < 0);
  assert.ok(signalWeight({ status: 'dropped', score: null }) < 0);
  assert.equal(signalWeight({ status: 'planned', score: null }), 0);
  assert.ok(signalWeight({ status: 'completed', score: null }) > 0);
});

test('the stage follows how many signals there are', () => {
  assert.equal(stageOf(0), 'start');
  assert.equal(stageOf(2), 'start');
  assert.equal(stageOf(3), 'warming');
  assert.equal(stageOf(9), 'warming');
  assert.equal(stageOf(10), 'tuned');
});

test('a rare shared tag matches better than a common one, and disliked tags count against', () => {
  const taste = tasteOf([liked(1, 'Steins;Gate', 10, ['time travel', 'thriller', 'comedy']), liked(2, 'Some Sports Show', 2, ['sports', 'comedy'])], counts);
  const timeTravel = matchOf(taste, ['time travel'], counts);
  const comedy = matchOf(taste, ['comedy'], counts);
  const sports = matchOf(taste, ['sports'], counts);
  assert.ok(timeTravel > comedy, 'time travel says more than comedy');
  assert.ok(sports < 0, 'the disliked tag pulls down');
  assert.equal(matchOf(taste, ['adapted to anime'], counts), 0, 'catalog housekeeping tags are ignored');
});

test('ranking prefers the closer match, keeps one series from filling the list, and explains itself', () => {
  const taste = tasteOf([liked(1, 'Steins;Gate', 10, ['time travel', 'thriller'])], counts);
  const ranked = rank(taste, [
    cand(10, 'Erased', ['time travel', 'thriller']),
    cand(11, 'Funny Thing', ['comedy']),
    cand(12, 'Loop Saga', ['time travel']),
    cand(13, 'Loop Saga 2nd Season', ['time travel']),
    cand(14, 'Loop Saga 3rd Season', ['time travel']),
  ], counts, 'anime');
  assert.equal(ranked[0]?.candidate.name, 'Erased');
  assert.equal(ranked.filter((r) => r.candidate.name.startsWith('Loop Saga')).length, 1);
  assert.ok(!ranked.some((r) => r.candidate.name === 'Funny Thing'), 'no shared taste, not recommended');
  const first = ranked[0];
  assert.ok(first);
  const why = reasonFor(taste, first.candidate, counts);
  assert.equal(why.reason, 'Because you gave Steins;Gate a 10');
  assert.deepEqual(why.shared, ['time travel', 'thriller']);
});

test('with equal taste match, the better and better-known title wins', () => {
  const taste = tasteOf([liked(1, 'A', 9, ['time travel'])], counts);
  const ranked = rank(taste, [cand(20, 'Obscure One', ['time travel'], { outside: 7, popularity: 0 }), cand(21, 'Loved One', ['time travel'], { outside: 9, popularity: 2000 })], counts, 'anime');
  assert.equal(ranked[0]?.candidate.name, 'Loved One');
});

test('a poorly rated title is never recommended, and a 3x3 leaves out the series it was built from', () => {
  const taste = tasteOf([liked(1, 'Loop Saga', 10, ['time travel'])], counts);
  const pool = [cand(30, 'Bad But Close', ['time travel'], { outside: 5.9 }), cand(31, 'Loop Saga 2nd Season', ['time travel'], { related: true }), cand(32, 'Erased', ['time travel'])];
  assert.deepEqual(rank(taste, pool, counts, 'anime').map((r) => r.candidate.name).sort(), ['Erased', 'Loop Saga 2nd Season']);
  assert.deepEqual(rank(taste, pool, counts, 'anime', { avoid: ['Loop Saga'], newOnly: true }).map((r) => r.candidate.name), ['Erased']);
});

test('a later season comes down to the name of its series', () => {
  assert.equal(seriesBase('Boku no Hero Academia: Final Season'), 'boku no hero academia');
  assert.equal(seriesBase('Shingeki no Kyojin Season 3 Part 2'), 'shingeki no kyojin');
  assert.equal(seriesBase('Kusuriya no Hitorigoto 2nd Season'), 'kusuriya no hitorigoto');
  assert.equal(seriesBase('Mob Psycho 100 II'), 'mob psycho 100');
  assert.equal(seriesBase('Steins;Gate'), 'steins gate');
});

test('a pick is walked back to the first season, and not into another series', () => {
  const part = (id: number, name: string, year: number, format = 'tv', season = 'spring') => ({ id, name, year, season, format });
  const final = part(8, 'Boku no Hero Academia: Final Season', 2025, 'tv', 'fall');
  const linked = [final, part(1, 'Boku no Hero Academia', 2016), part(2, 'Boku no Hero Academia 2nd Season', 2017), part(3, 'Boku no Hero Academia the Movie: Futari no Hero', 2018, 'movie'), part(4, 'Ranma 1/2', 1989)];
  assert.equal(startOf(final, linked)?.id, 1);
  // The first season is its own beginning, and a crossover with an older show is not a prequel.
  assert.equal(startOf(linked[1]!, linked), null);
  assert.equal(startOf(part(9, 'Fate/Zero', 2011), [part(10, 'Fate/stay night', 2006)]), null);
  // A film stays a film unless there is a series before it.
  assert.equal(startOf(linked[3]!, linked)?.id, 1);
});
