import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanAniListName, fetchAniListList, parseAniListPage } from './anilist';
import { InputError } from './library';

const entry = (id: number, extra: Record<string, unknown> = {}) => ({
  status: 'CURRENT', progress: 5, score: 8.4,
  startedAt: { year: 2024, month: 1, day: 9 }, completedAt: { year: null, month: null, day: null },
  media: { id, idMal: id + 1000, title: { romaji: 'Sousou no Frieren', english: 'Frieren' } },
  ...extra,
});
const page = (entries: unknown[], more = false) => ({ data: { MediaListCollection: { hasNextChunk: more, lists: [{ entries }] } } });

test('reads entries: status, whole score, full dates only, both ids, no notes', () => {
  const { items } = parseAniListPage(page([entry(1), entry(2, { status: 'PAUSED', score: 0, startedAt: { year: 2024, month: null, day: null } })]), 'anime');
  assert.deepEqual(items[0], {
    media: 'anime', ids: [{ site: 'anilist', externalId: '1' }, { site: 'myanimelist', externalId: '1001' }], title: 'Frieren',
    status: 'inProgress', progress: 5, score: 8, review: null, startedAt: '2024-01-09T00:00:00.000Z', finishedAt: null,
  });
  assert.equal(items[1]?.status, 'onHold');
  assert.equal(items[1]?.score, null);
  assert.equal(items[1]?.startedAt, null);
});

test('skips what it cannot use and counts a title on two lists once', () => {
  const { items } = parseAniListPage(page([entry(1), entry(1), entry(3, { status: 'WHATEVER' }), 'junk', { status: 'CURRENT' }]), 'manga');
  assert.equal(items.length, 1);
  assert.deepEqual(parseAniListPage({ nope: true }, 'anime'), { items: [], more: false });
});

test('names are checked before anything is sent', () => {
  assert.equal(cleanAniListName(' @frieren_fan '), 'frieren_fan');
  for (const bad of ['', 'a', 'has space', 'x'.repeat(21), 'semi;colon', 42]) assert.throws(() => cleanAniListName(bad), InputError);
});

test('fetches anime then manga, following chunks, and explains failures', async () => {
  const calls: Array<{ type: string; chunk: number }> = [];
  const fake = ((_url: unknown, init?: RequestInit) => {
    const { variables } = JSON.parse(String(init?.body)) as { variables: { type: string; chunk: number } };
    calls.push({ type: variables.type, chunk: variables.chunk });
    const more = variables.type === 'ANIME' && variables.chunk === 1;
    return Promise.resolve(Response.json(page([entry(variables.chunk * 10 + (variables.type === 'ANIME' ? 0 : 5))], more)));
  }) as typeof fetch;
  const list = await fetchAniListList('frieren_fan', fake);
  assert.deepEqual(calls, [{ type: 'ANIME', chunk: 1 }, { type: 'ANIME', chunk: 2 }, { type: 'MANGA', chunk: 1 }]);
  assert.deepEqual(list.map((i) => i.media), ['anime', 'anime', 'manga']);

  const failing = (status: number, body: unknown) => (() => Promise.resolve(Response.json(body, { status }))) as typeof fetch;
  await assert.rejects(fetchAniListList('nobody', failing(404, { errors: [{ message: 'User not found' }] })), /no user called nobody/);
  await assert.rejects(fetchAniListList('shy', failing(200, { errors: [{ message: 'Private User' }] })), /private/);
  await assert.rejects(fetchAniListList('busy', failing(429, {})), /busy/);
  await assert.rejects(fetchAniListList('down', (() => Promise.reject(new Error('offline'))) as typeof fetch), /did not answer/);
});
