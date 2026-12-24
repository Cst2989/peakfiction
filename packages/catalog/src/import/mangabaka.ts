// Imports the MangaBaka series dump. Usage: pnpm import:mangabaka [path-to-series.sqlite] [--since=YYYY-MM-DD]
// Download: see https://api.mangabaka.org/v2/database/manifest.json (zip, checksum in the manifest).
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { connect } from '../db';
import { MANGABAKA, seriesToIncoming } from './mangabaka-parse';
import type { SeriesRow, SeriesSourceRow, SeriesTagRow, SeriesTitleRow } from './mangabaka-parse';
import { ensureSource, failRun, finishRun, startRun, writeBatch } from './write';
import type { Incoming } from './write';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--')) ?? join(root, 'data/dumps/mangabaka/series.sqlite');
// --since=2026-12-20: only series the source changed on or after that day. For the daily run, which would
// otherwise rewrite 300,000 series to pick up a few thousand changes. Titles it skips are not marked removed.
const since = args.find((a) => a.startsWith('--since='))?.slice('--since='.length) ?? null;
if (since !== null && !/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error('--since takes a day, as in --since=2026-12-20');
const PAGE = 500;

const dump = new DatabaseSync(file, { readOnly: true });
const metaRow = dump.prepare("select value from meta where key = 'generated_at'").get() as { value: string } | undefined;
const version = metaRow?.value ?? 'unknown';

const { db, close } = connect();
await ensureSource(db, {
  id: MANGABAKA,
  name: 'MangaBaka',
  url: 'https://mangabaka.org',
  licence: 'CC BY-NC-SA 4.0',
  licenceUrl: 'https://mangabaka.org/about/data-license',
  attribution: 'Manga data from MangaBaka (mangabaka.org) and the providers it draws on.',
  notes: 'Non-commercial only: a paid licence is needed once the app earns money, ads included. Share-alike. Descriptions and covers mostly come from other sites and stay under those sites\' terms: descriptions are stored but marked third-party. Covers are linked, not copied: the browser loads them from MangaBaka.',
});

const pageOfSeries = dump.prepare(
  'select id, canonical_url, authors, artists, description, published_start_date, published_end_date, status, content_rating, type, original_language, final_volume, total_chapters, cover_url_template from series where id > ? and (? is null or last_updated_at >= ?) order by id limit ?',
);
const titlesIn = dump.prepare('select series_id, position, language, traits, title, is_primary from series_titles where series_id between ? and ?');
const sourcesIn = dump.prepare('select series_id, provider, id from series_sources where series_id between ? and ?');
const tagsIn = dump.prepare('select st.series_id as series_id, t.name as name, t.is_genre as is_genre from series_tags st join tags t on t.id = st.tag_id where st.series_id between ? and ?');

function group<T extends { series_id: number }>(rows: T[]): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const row of rows) {
    const list = out.get(row.series_id);
    if (list) list.push(row);
    else out.set(row.series_id, [row]);
  }
  return out;
}

const run = await startRun(db, MANGABAKA, version);
let seen = 0;
let skipped = 0;
try {
  let after = 0;
  for (;;) {
    const series = pageOfSeries.all(after, since, since, PAGE) as SeriesRow[];
    const firstRow = series[0];
    const lastRow = series[series.length - 1];
    if (!firstRow || !lastRow) break;
    const titles = group(titlesIn.all(firstRow.id, lastRow.id) as SeriesTitleRow[]);
    const sources = group(sourcesIn.all(firstRow.id, lastRow.id) as SeriesSourceRow[]);
    const tags = group(tagsIn.all(firstRow.id, lastRow.id) as SeriesTagRow[]);
    const batch: Incoming[] = [];
    for (const s of series) {
      const incoming = seriesToIncoming(s, titles.get(s.id) ?? [], sources.get(s.id) ?? [], tags.get(s.id) ?? []);
      if (incoming) batch.push(incoming);
      else skipped++;
    }
    await writeBatch(db, MANGABAKA, batch);
    seen += batch.length;
    after = lastRow.id;
    if (seen % 25000 < PAGE) console.log(`${seen} series…`);
  }
  const removed = await finishRun(db, run, MANGABAKA, { seen, skipped }, { partial: since !== null });
  console.log(JSON.stringify({ source: MANGABAKA, version, since, seen, skipped, removed }));
} catch (error) {
  await failRun(db, run.id, error);
  throw error;
} finally {
  dump.close();
  await close();
}
