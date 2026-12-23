import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aodToIncoming, externalIdFromUrl, meta, parseAodLine, usablePicture } from './aod-parse';

const line = JSON.stringify({
  sources: ['https://anilist.co/anime/142051', 'https://kitsu.app/anime/47450', 'https://myanimelist.net/anime/51478', 'https://www.animenewsnetwork.com/encyclopedia/anime.php?id=24'],
  title: '!NVADE SHOW!', type: 'SPECIAL', episodes: 1, status: 'FINISHED', animeSeason: { season: 'FALL', year: 2020 },
  picture: 'https://cdn.example/x.jpg', synonyms: ['Invade Show!', '!NVADE SHOW!', 'Invade Show!'], studios: ['sanzigen'], producers: [], tags: ['band', 'music'],
});

test('reads site ids from source URLs, and ignores sites it does not know', () => {
  assert.deepEqual(externalIdFromUrl('https://myanimelist.net/anime/51478'), { site: 'myanimelist', externalId: '51478' });
  assert.deepEqual(externalIdFromUrl('https://www.animenewsnetwork.com/encyclopedia/anime.php?id=24'), { site: 'ann', externalId: '24' });
  assert.equal(externalIdFromUrl('https://example.com/anime/1'), null);
  assert.equal(externalIdFromUrl('not a url'), null);
});

test('rejects what is not a record: bad JSON, the metadata line, records without a title or sources', () => {
  assert.equal(parseAodLine('{'), null);
  assert.equal(parseAodLine(JSON.stringify({ license: {}, lastUpdate: '2026-12-13' })), null);
  assert.equal(parseAodLine(JSON.stringify({ title: 'x', sources: [] })), null);
  assert.equal(parseAodLine(JSON.stringify({ title: '  ', sources: ['https://anilist.co/anime/1'] })), null);
  assert.deepEqual(meta(JSON.stringify({ lastUpdate: '2026-12-13' })), { lastUpdate: '2026-12-13' });
});

test('maps a record: key from the best-ranked id, the cover link, synonyms without repeats', () => {
  const record = parseAodLine(line);
  assert.ok(record);
  const out = aodToIncoming(record, new Map());
  assert.ok(out);
  assert.equal(out.title.sourceKey, 'myanimelist:51478');
  assert.equal(out.title.format, 'special');
  assert.equal(out.title.year, 2020);
  assert.equal(out.title.season, 'fall');
  assert.equal(out.title.episodes, 1);
  assert.equal(out.externalIds.length, 4);
  assert.deepEqual(out.names.map((n) => n.text), ['!NVADE SHOW!', 'Invade Show!']);
  assert.equal(out.title.coverUrl, 'https://cdn.example/x.jpg');
  assert.equal(usablePicture('https://raw.githubusercontent.com/x/no_pic.png'), null);
  assert.equal(usablePicture('http://plain.example/x.jpg'), null);
});

test('a record keeps the key it had before, even when a better-ranked id appears', () => {
  const record = parseAodLine(line);
  assert.ok(record);
  const out = aodToIncoming(record, new Map([['kitsu:47450', 'kitsu:47450']]));
  assert.equal(out?.title.sourceKey, 'kitsu:47450');
});

test('untrusted values are dropped, not passed on', () => {
  const record = parseAodLine(JSON.stringify({ sources: ['https://anilist.co/anime/1'], title: 'x', episodes: -3, animeSeason: { season: 'UNDEFINED', year: 99999 }, tags: [1, null, 'ok'] }));
  assert.ok(record);
  assert.equal(record.episodes, 0);
  assert.equal(record.year, null);
  assert.equal(record.season, null);
  assert.deepEqual(record.tags, ['ok']);
});
