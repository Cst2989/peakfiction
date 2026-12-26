import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShapeError } from './check';
import { ago, entryDate, progressMeta, titleMeta } from './format';
import { activityVerb as verb } from './format';
import { paceNote } from './format';
import { entry, libraryItem } from './types';
import type { TitleSummary } from './types';

const frieren: TitleSummary = { id: 1, key: 'aod:myanimelist:52991', media: 'anime', format: 'tv', title: 'Frieren', nativeTitle: null, year: 2023, total: 28, totalFinal: true, cover: null, volumes: null };
const now = new Date('2026-12-21T12:00:00Z');

test('meta lines', () => {
  assert.equal(titleMeta(frieren), 'TV · 2023 · 28 episodes');
  assert.equal(titleMeta({ ...frieren, media: 'manga', format: 'manhwa', total: 1, year: null }), 'Manhwa · 1 chapter');
  assert.equal(progressMeta(frieren, { status: 'inProgress', progress: 12 }), 'TV · 2023 · Episode 12 of 28');
  assert.equal(progressMeta({ ...frieren, media: 'manga', format: 'manga', total: 137, totalFinal: false }, { status: 'inProgress', progress: 141 }), 'Manga · 2023 · Chapter 141');
  assert.equal(progressMeta({ ...frieren, media: 'manga', format: 'manga', total: 137, totalFinal: false }, { status: 'inProgress', progress: 13 }), 'Manga · 2023 · Chapter 13 of 137+');
  assert.equal(progressMeta({ ...frieren, total: null }, { status: 'inProgress', progress: 3 }), 'TV · 2023 · Episode 3');
  assert.equal(progressMeta(frieren, { status: 'planned', progress: 0 }), 'TV · 2023 · 28 episodes');
});

test('relative times', () => {
  assert.equal(ago('2026-12-21T11:59:50Z', now), 'now');
  assert.equal(ago('2026-12-21T11:22:00Z', now), '38m');
  assert.equal(ago('2026-12-21T07:00:00Z', now), '5h');
  assert.equal(ago('2026-12-19T12:00:00Z', now), '2d');
  assert.equal(ago('2026-12-01T12:00:00Z', now), '2w');
  assert.equal(ago('2026-03-01T12:00:00Z', now), 'Mar 2026');
  const base = { status: 'inProgress' as const, progress: 1, score: null, review: null, startedAt: null, finishedAt: null, createdAt: '2026-12-19T12:00:00Z', updatedAt: '2026-12-19T12:00:00Z', change: null, changeFrom: null };
  assert.equal(entryDate(base, now), 'Updated 2d ago');
  assert.equal(entryDate({ ...base, status: 'completed', finishedAt: '2026-03-01T12:00:00Z' }, now), 'Finished Mar 2026');
});

test('responses with the wrong shape are refused', () => {
  const good = { status: 'planned', progress: 0, score: null, review: null, startedAt: null, finishedAt: null, createdAt: 'x', updatedAt: 'y', change: null, changeFrom: null };
  assert.deepEqual(entry(good), good);
  assert.throws(() => entry({ ...good, status: 'loved' }), ShapeError);
  assert.throws(() => entry({ ...good, progress: '3' }), ShapeError);
  assert.throws(() => libraryItem({ title: { ...frieren, media: 'film' }, entry: good }), ShapeError);
  assert.throws(() => libraryItem(null), ShapeError);
});

test('challenge pace compares what is finished with how much of the year has gone', () => {
  const july = new Date('2026-07-02T12:00:00.000Z');
  assert.equal(paceNote({ goal: 24, done: 12 }, 2026, july), 'On pace');
  assert.equal(paceNote({ goal: 24, done: 15 }, 2026, july), '3 ahead of pace');
  assert.equal(paceNote({ goal: 24, done: 2 }, 2026, july), '10 behind pace');
  assert.equal(paceNote({ goal: 24, done: 24 }, 2026, july), 'Goal reached');
  assert.equal(paceNote({ goal: 24, done: 20 }, 2025, july), '4 short');
  assert.equal(paceNote({ goal: null, done: 3 }, 2026, july), '');
});

test('feed: lists sit among the activity by date, and late ones wait for their page', async () => {
  const { mixIn } = await import('./mixIn');
  const act = (when: string) => ({ entry: { updatedAt: when }, actor: { did: 'did:a' }, title: { id: Number(when.slice(8, 10)) } }) as unknown as Parameters<typeof mixIn>[0][number];
  const made = (rkey: string, when: string) => ({ owner: { did: 'did:b' }, list: { rkey, updatedAt: when } }) as unknown as Parameters<typeof mixIn>[1][number];
  const entries = [act('2026-12-20T00:00:00.000Z'), act('2026-12-10T00:00:00.000Z')];
  const lists = [made('old', '2026-12-01T00:00:00.000Z'), made('mid', '2026-12-15T00:00:00.000Z'), made('new', '2026-12-24T00:00:00.000Z')];
  const order = (more: boolean) => mixIn(entries, lists, more).map((r) => (r.kind === 'list' ? r.l.list.rkey : r.a.entry.updatedAt.slice(8, 10)));
  assert.deepEqual(order(false), ['new', '20', 'mid', '10', 'old']);
  // More pages to come: the oldest list may belong further down, so it is held back.
  assert.deepEqual(order(true), ['new', '20', 'mid', '10']);
  assert.deepEqual(mixIn([], lists, false).length, 3);
});

test('the feed says the one thing the last save changed', () => {
  const at = (over: object) => ({ status: 'inProgress' as const, progress: 77, change: 'progress' as const, changeFrom: 76, ...over });
  assert.equal(verb(at({}), 'manga'), 'read chapter 77');
  assert.equal(verb(at({ changeFrom: 70 }), 'manga'), 'read chapters 71 to 77');
  assert.equal(verb(at({ progress: 5, changeFrom: 4 }), 'anime'), 'watched episode 5');
  assert.equal(verb(at({ changeFrom: 80 }), 'manga'), 'is at chapter 77');
  assert.equal(verb(at({ change: 'score' }), 'manga'), 'rated');
  assert.equal(verb(at({ change: 'review' }), 'manga'), 'reviewed');
  assert.equal(verb(at({ change: 'status', status: 'completed' }), 'manga'), 'finished');
  assert.equal(verb(at({ change: null }), 'manga'), 'is reading');
});
