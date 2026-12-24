import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickMain, seriesToIncoming } from './mangabaka-parse';
import type { SeriesRow, SeriesTitleRow } from './mangabaka-parse';

const series: SeriesRow = {
  id: 904, canonical_url: 'https://mangabaka.org/manga/904/x', authors: '["A","B","A"]', artists: 'not json', description: ' Text. ',
  published_start_date: '2021-12-27', published_end_date: 'soon', status: 'completed', content_rating: 'suggestive', type: 'manga',
  original_language: 'ja', final_volume: 4.0, total_chapters: 27.5, cover_url_template: null,
};
const t = (position: number, language: string, traits: string[], title: string, primary = 0): SeriesTitleRow =>
  ({ series_id: 904, position, language, traits: JSON.stringify(traits), title, is_primary: primary });
const titles = [
  t(0, 'pt-br', [], 'A Classe da Elite', 1),
  t(1, 'en', [], 'Classroom of the Elite 2nd Year'),
  t(2, 'en', ['official'], 'Welcome to the Classroom of the Second-year', 1),
  t(3, 'ja-Latn', ['native'], 'Youkoso', 1),
  t(4, 'ja', ['native'], 'ようこそ', 1),
];

test('the official English title leads; without English, the romanised original', () => {
  assert.equal(pickMain(titles)?.title, 'Welcome to the Classroom of the Second-year');
  assert.equal(pickMain(titles.filter((x) => x.language !== 'en'))?.title, 'Youkoso');
  assert.equal(pickMain([]), undefined);
});

test('maps a series: ids renamed to our site names, bad values dropped, description marked third-party', () => {
  const out = seriesToIncoming(series, titles, [
    { series_id: 904, provider: 'my_anime_list', id: '123' },
    { series_id: 904, provider: 'unknown_site', id: '9' },
    { series_id: 904, provider: 'anilist', id: null },
  ], [{ series_id: 904, name: 'Drama', is_genre: 1 }, { series_id: 904, name: 'Drama', is_genre: 1 }]);
  assert.ok(out);
  assert.equal(out.title.sourceKey, '904');
  assert.equal(out.title.year, 2021);
  assert.equal(out.title.endDate, null);
  assert.equal(out.title.chapters, 27);
  assert.equal(out.title.volumes, 4);
  assert.equal(out.title.nsfw, false);
  assert.equal(out.title.synopsis, 'Text.');
  assert.equal(out.title.synopsisRights, 'third-party');
  assert.deepEqual(out.externalIds, [{ site: 'mangabaka', externalId: '904' }, { site: 'myanimelist', externalId: '123' }]);
  assert.deepEqual(out.credits, [{ role: 'author', position: 0, name: 'A' }, { role: 'author', position: 1, name: 'B' }]);
  assert.deepEqual(out.tags, [{ tag: 'Drama', isGenre: true }]);
  assert.equal(out.names.find((n) => n.kind === 'native')?.text, 'ようこそ');
  assert.equal(out.names.filter((n) => n.kind === 'main').length, 1);
});

test('adult ratings are flagged, and a series with no title is skipped', () => {
  assert.equal(seriesToIncoming({ ...series, content_rating: 'pornographic' }, titles, [], [])?.title.nsfw, true);
  assert.equal(seriesToIncoming(series, [t(0, 'en', [], '   ')], [], []), null);
});

test('news: a few new chapters are news, a correction of the count is not', async () => {
  const { newsOf } = await import('./write');
  const known = { id: 7, chapters: 370, status: 'releasing' };
  assert.deepEqual(newsOf(known, { chapters: 372, status: 'releasing' }), [{ titleId: 7, kind: 'chapters', fromCount: 370, toCount: 372 }]);
  assert.deepEqual(newsOf(known, { chapters: 370, status: 'releasing' }), []);
  assert.deepEqual(newsOf(known, { chapters: 369, status: 'releasing' }), []);
  assert.deepEqual(newsOf(known, { chapters: 900, status: 'releasing' }), []);
  assert.deepEqual(newsOf({ id: 7, chapters: null, status: 'releasing' }, { chapters: 12, status: 'releasing' }), []);
  assert.deepEqual(newsOf({ id: 9, chapters: null, status: 'upcoming' }, { chapters: null, status: 'ongoing' }), [{ titleId: 9, kind: 'airing', fromCount: null, toCount: null }]);
  assert.deepEqual(newsOf({ id: 9, chapters: null, status: 'ongoing' }, { chapters: null, status: 'ongoing' }), []);
});
