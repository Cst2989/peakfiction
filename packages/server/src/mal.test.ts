import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMalExport } from './mal';

const xml = `<?xml version="1.0" encoding="UTF-8" ?>
<myanimelist>
  <myinfo><user_name>someone</user_name></myinfo>
  <anime>
    <series_animedb_id>52991</series_animedb_id>
    <series_title><![CDATA[Sousou no Frieren]]></series_title>
    <my_watched_episodes>12</my_watched_episodes>
    <my_start_date>2023-10-01</my_start_date>
    <my_finish_date>0000-00-00</my_finish_date>
    <my_score>9</my_score>
    <my_status>Watching</my_status>
    <my_comments><![CDATA[Quiet & sad <3]]></my_comments>
  </anime>
  <anime>
    <series_animedb_id>44511</series_animedb_id>
    <series_title>Chainsaw Man &amp; friends</series_title>
    <my_watched_episodes>12</my_watched_episodes>
    <my_start_date>2022-10-00</my_start_date>
    <my_finish_date>2022-12-28</my_finish_date>
    <my_score>0</my_score>
    <my_status>Completed</my_status>
    <my_comments><![CDATA[]]></my_comments>
  </anime>
  <anime><series_animedb_id>1</series_animedb_id><my_status>Loved it</my_status></anime>
  <anime><series_animedb_id>52991</series_animedb_id><my_status>Dropped</my_status></anime>
  <anime><series_animedb_id>drop table</series_animedb_id><my_status>Dropped</my_status></anime>
  <manga>
    <manga_mangadb_id>116778</manga_mangadb_id>
    <manga_title><![CDATA[Chainsaw Man]]></manga_title>
    <my_read_volumes>11</my_read_volumes>
    <my_read_chapters>97</my_read_chapters>
    <my_score>10</my_score>
    <my_status>Plan to Read</my_status>
  </manga>
  <manga><manga_mangadb_id>2</manga_mangadb_id><manga_title>Berserk</manga_title><my_read_chapters>-5</my_read_chapters><my_score>77</my_score><my_status>On-Hold</my_status></manga>
</myanimelist>`;

test('reads anime and manga, with statuses, scores, dates and comments', () => {
  const items = parseMalExport(xml);
  assert.equal(items.length, 4);
  assert.deepEqual(items[0], { media: 'anime', malId: '52991', title: 'Sousou no Frieren', status: 'inProgress', progress: 12, score: 9, review: 'Quiet & sad <3', startedAt: '2023-10-01T00:00:00.000Z', finishedAt: null });
  assert.equal(items[1]?.title, 'Chainsaw Man & friends');
  assert.equal(items[1]?.score, null);
  assert.equal(items[1]?.startedAt, null);
  assert.equal(items[1]?.finishedAt, '2022-12-28T00:00:00.000Z');
  assert.deepEqual([items[2]?.media, items[2]?.status, items[2]?.progress, items[2]?.score], ['manga', 'planned', 97, 10]);
});

test('bad rows are dropped or cleaned, never trusted', () => {
  const items = parseMalExport(xml);
  assert.ok(!items.some((i) => i.malId === '1'), 'unknown status is skipped');
  assert.equal(items.filter((i) => i.malId === '52991').length, 1, 'duplicates are skipped');
  assert.ok(!items.some((i) => i.malId.includes(' ')), 'ids must be numbers');
  const berserk = items.find((i) => i.malId === '2');
  assert.deepEqual([berserk?.progress, berserk?.score, berserk?.status], [0, null, 'onHold']);
  assert.deepEqual(parseMalExport('not xml at all'), []);
});
