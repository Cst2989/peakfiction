// A small made-up catalog for a fresh local or test database, so the screens have something to show
// without downloading the real catalogs. Every title here is invented. Refuses to touch anything but a local database.
import { sql } from 'drizzle-orm';
import { connect } from './db';
import { refreshTagTitles } from './tag-titles';

const url = process.env.DATABASE_URL ?? '';
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error('seed-dev only runs against a local database (localhost or 127.0.0.1).');

const GENRES = ['action', 'adventure', 'comedy', 'drama', 'fantasy', 'romance', 'sci-fi', 'slice of life', 'mystery', 'sports', 'music', 'supernatural'];
const THEMES = ['school club', 'time travel', 'found family', 'tournament', 'rivalry', 'coming of age', 'heist', 'cooking', 'space travel', 'detective'];
const FIRST = ['Paper', 'Silent', 'Midnight', 'Copper', 'Glass', 'Hollow', 'Summer', 'Iron', 'Distant', 'Lantern', 'Violet', 'Northern'];
const SECOND = ['Orchestra', 'Runners', 'Garden', 'Signal', 'Harbour', 'Crown', 'Letters', 'Circuit', 'Kitchen', 'Atlas', 'Parade', 'Station'];

const { db, close } = connect();
try {
  const [have] = (await db.execute(sql`select count(*)::int as n from title`)) as unknown as Array<{ n: number }>;
  if ((have?.n ?? 0) > 0) {
    console.log(`seed-dev: the catalog already has ${have?.n} titles, nothing added`);
  } else {
    for (const s of [{ id: 'aod', name: 'Sample anime' }, { id: 'mangabaka', name: 'Sample manga' }]) {
      await db.execute(sql`insert into data_source (id, name, url, licence, licence_url, attribution, notes)
        values (${s.id}, ${s.name}, 'http://localhost', 'none', 'http://localhost', 'Made-up sample data.', 'For development only.') on conflict (id) do nothing`);
    }
    let n = 0;
    for (const media of ['anime', 'manga'] as const) {
      const source = media === 'anime' ? 'aod' : 'mangabaka';
      for (let i = 0; i < 36; i++) {
        n += 1;
        const name = `${FIRST[i % FIRST.length]} ${SECOND[(i * 5 + (media === 'manga' ? 3 : 0)) % SECOND.length]}${i >= 24 ? ' II' : ''}`;
        const finished = i % 3 !== 0;
        const count = 12 + (i % 5) * 6;
        const score = 7.4 + ((i * 7) % 16) / 10;
        const [row] = (await db.execute(sql`
          insert into title (media, primary_source, source_key, format, title_main, status, year, episodes, chapters, popularity, synopsis)
          values (${media}, ${source}, ${`seed-${n}`}, ${media === 'anime' ? 'tv' : 'manga'}, ${name}, ${finished ? 'finished' : 'ongoing'}, ${2012 + (i % 14)},
            ${media === 'anime' ? count : null}, ${media === 'manga' ? count * 4 : null}, ${media === 'anime' ? 2000 + Math.round(score * 10) : 9000 - i * 150},
            ${`A made-up story about ${THEMES[i % THEMES.length]}, written to fill this page during development. It runs for a few sentences so a description has room to wrap. Nothing here is a real series.`})
          returning id`)) as unknown as Array<{ id: number | string }>;
        const id = Number(row?.id);
        await db.execute(sql`insert into title_name (title_id, source, position, text, lang, kind) values (${id}, ${source}, 0, ${name}, 'en', 'main')`);
        const tags = [GENRES[i % GENRES.length], GENRES[(i + 4) % GENRES.length], THEMES[i % THEMES.length], THEMES[(i + 3) % THEMES.length]];
        for (const tag of new Set(tags)) await db.execute(sql`insert into title_tag (title_id, source, tag, is_genre) values (${id}, ${source}, ${tag}, ${GENRES.includes(tag ?? '')})`);
        await db.execute(sql`insert into title_rating (title_id, site, score, votes) values (${id}, 'combined', ${score}, ${9000 - i * 150})`);
      }
    }
    await db.execute(sql`insert into tag_stat (tag, anime, manga) select lower(g.tag), count(*) filter (where g.source = 'aod'), count(*) filter (where g.source <> 'aod') from title_tag g group by 1 on conflict (tag) do update set anime = excluded.anime, manga = excluded.manga`);
    await refreshTagTitles(db);
    console.log(`seed-dev: added ${n} made-up titles`);
  }
} finally {
  await close();
}
