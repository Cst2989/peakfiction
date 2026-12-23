import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanKitsuName, fetchKitsuList, parseKitsuPage } from './kitsu';
import { InputError } from './library';

const entry = (id: string, attrs: Record<string, unknown> = {}, media = 'anime') => ({
  id: `e${id}`, type: 'libraryEntries',
  attributes: { status: 'current', progress: 12, ratingTwenty: 17, startedAt: '2017-07-13T00:00:00.000Z', finishedAt: null, private: false, ...attrs },
  relationships: { [media]: { data: { type: media, id } } },
});
const page = (data: unknown[], next = false, media = 'anime') => ({ data, included: [{ id: '8314', type: media, attributes: { canonicalTitle: 'Durarara!!x2 Shou' } }], links: next ? { next: 'https://kitsu.io/next' } : {} });

test('reads entries: status, a 20-point score as 10, dates, the Kitsu id, no notes', () => {
  const { items, more } = parseKitsuPage(page([entry('8314'), entry('9', { status: 'on_hold', ratingTwenty: null, startedAt: null })], true), 'anime');
  assert.deepEqual(items[0], {
    media: 'anime', ids: [{ site: 'kitsu', externalId: '8314' }], title: 'Durarara!!x2 Shou', status: 'inProgress', progress: 12, score: 9,
    review: null, startedAt: '2017-07-13T00:00:00.000Z', finishedAt: null,
  });
  assert.equal(items[1]?.status, 'onHold');
  assert.equal(items[1]?.score, null);
  assert.equal(items[1]?.title, 'Kitsu anime 9');
  assert.equal(more, true);
});

test('skips private entries and anything malformed', () => {
  const { items } = parseKitsuPage(page([entry('1', { private: true }), entry('2', { status: 'nope' }), entry('x; drop'), 'junk', { attributes: {} }]), 'anime');
  assert.equal(items.length, 0);
  assert.deepEqual(parseKitsuPage(null, 'manga'), { items: [], more: false });
});

test('accepts a name or a profile link, and refuses the rest before anything is sent', () => {
  assert.equal(cleanKitsuName(' @frieren_fan '), 'frieren_fan');
  assert.equal(cleanKitsuName('https://kitsu.app/users/frieren_fan/library'), 'frieren_fan');
  for (const bad of ['', 'a', 'semi;colon', 'x'.repeat(41), 7]) assert.throws(() => cleanKitsuName(bad), InputError);
});

test('finds the user, reads anime then manga across pages, and explains failures', async () => {
  const calls: string[] = [];
  const fake = ((url: unknown) => {
    const u = decodeURIComponent(String(url));
    calls.push(u.replace('https://kitsu.io/api/edge', '').replace(/&fields.*?(?=&page|$)/, ''));
    if (u.includes('/users?')) return Promise.resolve(Response.json({ data: u.includes('filter[slug]') ? [{ id: '185952', type: 'users' }] : [] }));
    const media = u.includes('filter[kind]=anime') ? 'anime' : 'manga';
    const first = u.includes('page[offset]=0');
    return Promise.resolve(Response.json(page([entry(first ? '8314' : '77', {}, media)], media === 'anime' && first, media)));
  }) as typeof fetch;
  const list = await fetchKitsuList('frieren_fan', fake);
  assert.deepEqual(list.map((i) => `${i.media}:${i.ids[0]?.externalId}`), ['anime:8314', 'anime:77', 'manga:8314']);
  assert.equal(calls.filter((c) => c.startsWith('/library-entries')).length, 3);

  const nobody = (() => Promise.resolve(Response.json({ data: [] }))) as typeof fetch;
  await assert.rejects(fetchKitsuList('nobody', nobody), /no user called nobody/);
  const twins = (() => Promise.resolve(Response.json({ data: [{ id: '1' }, { id: '2' }] }))) as typeof fetch;
  await assert.rejects(fetchKitsuList('twin', twins), /More than one/);
  await assert.rejects(fetchKitsuList('busy', (() => Promise.resolve(new Response('', { status: 429 }))) as typeof fetch), /busy/);
  await assert.rejects(fetchKitsuList('down', (() => Promise.reject(new Error('offline'))) as typeof fetch), /did not answer/);
});
