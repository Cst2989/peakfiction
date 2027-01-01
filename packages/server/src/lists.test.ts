import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseJetstreamEvent } from './indexer';
import { InvalidRecordError, isListKey, parseListRecord } from './lexicon';
import { InputError } from './library';
import { buildListRecord, parseListInput } from './lists';

const subject = (n: number) => ({ key: `aod:myanimelist:${n}`, media: 'anime' as const, title: `Title ${n}` });
const now = new Date('2026-12-23T10:00:00.000Z');

test('list input: trims, removes repeats, and refuses what cannot be a list', () => {
  assert.deepEqual(parseListInput({ name: '  Best   of 2026 ', description: ' ', titleIds: [3, 1, 3] }), { name: 'Best of 2026', description: null, hidden: false, titleIds: [3, 1], notes: {} });
  for (const bad of [null, {}, { name: '' }, { name: 'x'.repeat(101) }, { name: 'ok', description: 5 }, { name: 'ok', titleIds: ['1'] }, { name: 'ok', titleIds: [0] }, { name: 'ok', titleIds: Array.from({ length: 501 }, (_, i) => i + 1) }, { name: 'ok', description: 'y'.repeat(1001) }]) {
    assert.throws(() => parseListInput(bad), InputError);
  }
});

test('list input: fields left out keep their current value', () => {
  const current = { name: 'Old', description: 'Why', hidden: true, titleIds: [1, 2] };
  assert.deepEqual(parseListInput({ name: 'New' }, current), { name: 'New', description: 'Why', hidden: true, titleIds: [1, 2], notes: {} });
  assert.deepEqual(parseListInput({ description: null, titleIds: [2] }, current), { name: 'Old', description: null, hidden: true, titleIds: [2], notes: {} });
  // Notes stay with the titles that stay, a new note replaces the old one, and an empty one removes it.
  const noted = { ...current, notes: { 1: 'first', 2: 'second' } };
  assert.deepEqual(parseListInput({ titleIds: [2, 3] }, noted).notes, { 2: 'second' });
  assert.deepEqual(parseListInput({ notes: { 1: ' better ', 2: '', 9: 'not on the list' } }, noted).notes, { 1: 'better' });
  assert.throws(() => parseListInput({ notes: { 1: 'x'.repeat(301) } }, noted), InputError);
  assert.equal(parseListInput({ hidden: false }, current).hidden, false);
  assert.equal(parseListInput({ name: 'Fresh' }).hidden, false, 'a new list is public unless asked otherwise');
});

test('the record keeps order, skips unknown titles, keeps its first date, and passes the lexicon', () => {
  const subjects = new Map([[1, subject(1)], [2, subject(2)]]);
  const record = buildListRecord({ name: 'Comfort', description: null, hidden: false, titleIds: [2, 99, 1] }, subjects, '2026-01-01T00:00:00.000Z', now);
  assert.deepEqual(record.items.map((i) => i.subject.key), ['aod:myanimelist:2', 'aod:myanimelist:1']);
  assert.equal(record.createdAt, '2026-01-01T00:00:00.000Z');
  assert.equal(record.updatedAt, now.toISOString());
  assert.equal('description' in record, false);
  assert.equal('visibility' in record, false, 'a public list says nothing about visibility');
  const hidden = buildListRecord({ name: 'Mine', description: null, hidden: true, titleIds: [1] }, subjects, null, now);
  assert.equal(parseListRecord(hidden).visibility, 'hidden');
  assert.equal(parseListRecord(record).name, 'Comfort');
});

test('records from the network are checked', () => {
  const good = buildListRecord({ name: 'A', description: 'B', hidden: false, titleIds: [1] }, new Map([[1, subject(1)]]), null, now);
  for (const bad of [{ ...good, name: '   ' }, { ...good, items: 'nope' }, { ...good, items: [{ subject: { key: 'k' } }] }, { ...good, createdAt: 'yesterday' }, { $type: 'app.peakfiction.list' }]) {
    assert.throws(() => parseListRecord(bad), InvalidRecordError);
  }
  assert.equal(isListKey('3lbz5kq2xyz2a'), true);
  for (const bad of ['', 'short', '3lbz5kq2xyz2A', '../../etc/pass', 'aod:myanimelist:1']) assert.equal(isListKey(bad), false);
});

test('the event stream: list changes are read, bad ones dropped', () => {
  const record = buildListRecord({ name: 'A', description: null, hidden: false, titleIds: [1] }, new Map([[1, subject(1)]]), null, now);
  const event = (commit: Record<string, unknown>) => JSON.stringify({ did: 'did:plc:abc', time_us: 5, kind: 'commit', commit: { collection: 'app.peakfiction.list', rkey: '3lbz5kq2xyz2a', ...commit } });
  assert.equal(parseJetstreamEvent(event({ operation: 'create', record, cid: 'c' }))?.kind, 'putList');
  assert.equal(parseJetstreamEvent(event({ operation: 'delete' }))?.kind, 'deleteList');
  assert.equal(parseJetstreamEvent(event({ operation: 'create', record: { ...record, name: '' } })), null);
  assert.equal(parseJetstreamEvent(event({ operation: 'create', record, rkey: 'not-a-tid' })), null);
});

test('title links: the name in the address is plain, short and prefers English', async () => {
  const { englishNameOf, slugOf, titlePath } = await import('./titles');
  assert.equal(slugOf('Sousou no Frieren'), 'sousou-no-frieren');
  assert.equal(slugOf("Frieren: Beyond Journey's End"), 'frieren-beyond-journeys-end');
  assert.equal(slugOf('Pokémon — The Movie!!'), 'pokemon-the-movie');
  assert.equal(slugOf('進撃の巨人'), '');
  assert.ok(slugOf('a'.repeat(200)).length <= 60);
  assert.equal(englishNameOf('Koe no Katachi', [{ text: 'A Silent Voice', lang: 'en', kind: 'official' }, { text: 'KnK', lang: null, kind: 'synonym' }]), 'A Silent Voice');
  assert.equal(englishNameOf('Koe no Katachi', [{ text: 'Silent Voice', lang: 'en', kind: 'synonym' }]), 'Koe no Katachi');
  assert.equal(englishNameOf('進撃の巨人', [{ text: 'Attack on Titan', lang: 'en', kind: 'synonym' }]), 'Attack on Titan');
  assert.equal(titlePath(7, 'a-silent-voice'), '/title/7-a-silent-voice');
  assert.equal(titlePath(7, ''), '/title/7');
});

test('news: the words say where the reader is', async () => {
  const { chapterNews } = await import('./news');
  assert.deepEqual(chapterNews(372, 365), { headline: 'Chapter 372 is out', detail: '7 new since chapter 365, where you are' });
  assert.equal(chapterNews(1202, 1201).detail, 'Next after chapter 1201, where you are');
  assert.equal(chapterNews(5, 0).detail, 'You have not started it yet');
});
