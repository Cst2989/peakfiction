// Run with: node --test apps/extension/collect.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collect } from './collect.js';

const ep = (series, season, number, done = true, when = '2026-11-01T00:00:00Z', extra = {}) => ({ fully_watched: done, playhead: 100, date_played: when, panel: { id: `${series}-${season}-${number}`, episode_metadata: { series_id: series, series_title: series, season_number: season, season_title: `${series} S${season}`, episode_number: number, ...extra } } });
function pages(list) {
  return async (url, init) => {
    assert.equal(init.headers.authorization, 'Bearer abc');
    const u = new URL(url);
    if (u.pathname === '/accounts/v1/me') return { ok: true, status: 200, json: async () => ({ account_id: 'acc 1' }) };
    assert.equal(u.pathname, '/content/v2/acc%201/watch-history');
    const page = Number(u.searchParams.get('page') ?? 1);
    return { ok: true, status: 200, json: async () => list[page - 1] };
  };
}

test('sums episodes per season, merges dubs, follows pages', async () => {
  globalThis.window = { __peakFictionToken: 'Bearer abc' };
  globalThis.fetch = pages([
    { data: [ep('Show', 1, 1), ep('Show', 1, 2), ep('Show', 1, 2, true, '2026-12-01T00:00:00Z', { season_id: 'dub' }), ep('Show', 1, 3, false)], meta: { next_page: '/content/v2/acc%201/watch-history?page=2&page_size=100' } },
    { data: [ep('Show', 2, 13), ep('Other', 1, 1, false), { fully_watched: true, playhead: 5, date_played: '2026-01-01T00:00:00Z', panel: { id: 'm1', title: 'A Film', movie_metadata: {} } }], meta: {} },
  ]);
  const out = await collect();
  assert.equal(out.ok, true);
  assert.deepEqual(out.groups, [
    { series: 'Show', season: 'Show S1', seasonNumber: 1, watched: 2, highest: 2, lastWatched: '2026-12-01T00:00:00Z' },
    { series: 'Show', season: 'Show S2', seasonNumber: 2, watched: 1, highest: 13, lastWatched: '2026-11-01T00:00:00Z' },
    { series: 'A Film', season: null, seasonNumber: 1, watched: 1, highest: 0, lastWatched: '2026-01-01T00:00:00Z' },
  ]);
});

test('says why instead of guessing', async () => {
  globalThis.window = {};
  assert.deepEqual(await collect(), { ok: false, reason: 'no-token' });
  globalThis.window = { __peakFictionToken: 'Bearer abc' };
  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({}) });
  assert.deepEqual(await collect(), { ok: false, reason: 'signed-out' });
  globalThis.fetch = async (url) => ({ ok: true, status: 200, json: async () => (String(url).includes('/me') ? { account_id: 'a' } : { items: [] }) });
  assert.deepEqual(await collect(), { ok: false, reason: 'unknown-shape' });
});
