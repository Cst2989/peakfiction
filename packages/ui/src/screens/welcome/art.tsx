'use client';
import { useState } from 'react';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { FeedItem } from '../../components/FeedItem/FeedItem';
import { LibraryRow } from '../../components/LibraryRow/LibraryRow';
import { titleMeta } from '../../data/format';
import type { Showcase, TitleSummary } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { artStyles, wallStyles } from './WelcomeScreen.styles';

/** What the pictures are drawn from. Only what they show: a name, a cover, how long it is. */
export type Shown = Pick<TitleSummary, 'title' | 'cover' | 'media' | 'format' | 'year' | 'total'>;

const stand = (title: string, media: 'anime' | 'manga', total: number, year: number): Shown => ({ title, cover: null, media, format: media === 'anime' ? 'tv' : 'manga', year, total });

/** Shown until the real titles arrive, and if they never do. Without a cover, each gets its drawing. */
const STAND_INS: { anime: Shown[]; manga: Shown[] } = {
  anime: [
    stand('Frieren: Beyond Journey\'s End', 'anime', 28, 2023), stand('Fullmetal Alchemist: Brotherhood', 'anime', 64, 2009), stand('Steins;Gate', 'anime', 24, 2011), stand('The Apothecary Diaries', 'anime', 24, 2023),
    stand('A Silent Voice', 'anime', 1, 2016), stand('Attack on Titan', 'anime', 25, 2013), stand('Gintama', 'anime', 51, 2015), stand('Code Geass', 'anime', 25, 2006),
    stand('Clannad: After Story', 'anime', 24, 2008), stand('Hunter x Hunter', 'anime', 148, 2011), stand('Your Name.', 'anime', 1, 2016), stand('Mob Psycho 100', 'anime', 12, 2016),
    stand('Vinland Saga', 'anime', 24, 2019), stand('Monster', 'anime', 74, 2004),
  ],
  manga: [
    stand('Chainsaw Man', 'manga', 232, 2018), stand('Attack on Titan', 'manga', 141, 2009), stand('One Piece', 'manga', 1202, 1997), stand('Solo Leveling', 'manga', 201, 2018), stand('Tokyo Ghoul', 'manga', 144, 2011),
    stand('Demon Slayer', 'manga', 207, 2016), stand('Jujutsu Kaisen', 'manga', 272, 2018), stand('My Hero Academia', 'manga', 432, 2014), stand('One-Punch Man', 'manga', 244, 2012), stand('Naruto', 'manga', 700, 1999),
  ],
};

/** The real titles when there are enough of them, otherwise the stand-ins. */
export function shownFrom(data: Showcase | null): { anime: Shown[]; manga: Shown[] } {
  if (!data || data.anime.length < STAND_INS.anime.length || data.manga.length < STAND_INS.manga.length) return STAND_INS;
  return data;
}

const START = ['top', 'bottom', 'middle', 'top'] as const;

function WallColumn({ titles, index }: { titles: readonly Shown[]; index: number }) {
  const s = useStyles(wallStyles, { start: START[index] ?? 'top', extra: index === 3 });
  return (
    <Box style={s.column}>
      {titles.map((title, i) => (
        <Box key={i} style={s.tile}><CoverArt title={title.title} src={title.cover} size="fill" /></Box>
      ))}
    </Box>
  );
}

/** Sixteen covers as a slanted wall. Decorative: every title on it is named elsewhere on the page or not at all. */
export function CoverWall({ titles }: { titles: readonly Shown[] }) {
  const s = useStyles(wallStyles);
  return (
    <Box style={s.root} hidden testID="welcome-wall">
      <Box style={s.sheet}>
        {[0, 1, 2, 3].map((c) => <WallColumn key={c} index={c} titles={titles.slice(c * 4, c * 4 + 4)} />)}
      </Box>
    </Box>
  );
}

type DemoRow = { title: Shown; unit: 'episode' | 'chapter'; start: number; total: number };

/** Three things in progress, picked so the buttons have room to count and one of them is a tap from finished. */
function demoRows(shown: { anime: Shown[]; manga: Shown[] }): DemoRow[] {
  const series = shown.anime.filter((a) => (a.total ?? 0) >= 12 && (a.total ?? 0) <= 80);
  const books = shown.manga.filter((m) => (m.total ?? 0) >= 40);
  const [first, second] = series;
  const [book] = books;
  const rows: DemoRow[] = [];
  if (first) rows.push({ title: first, unit: 'episode', start: Math.round((first.total ?? 12) * 0.4), total: first.total ?? 12 });
  if (book) rows.push({ title: book, unit: 'chapter', start: Math.round((book.total ?? 40) * 0.6), total: book.total ?? 40 });
  if (second) rows.push({ title: second, unit: 'episode', start: (second.total ?? 12) - 1, total: second.total ?? 12 });
  return rows;
}

/**
 * The app's own progress rows, working, next to the record each tap would write.
 * Nothing is saved: it shows what signing in gets you, with the same parts the app uses.
 */
export function ProgressDemo({ shown }: { shown: { anime: Shown[]; manga: Shown[] } }) {
  const s = useStyles(artStyles);
  const rows = demoRows(shown);
  const [progress, setProgress] = useState<readonly number[] | null>(null);
  const [last, setLast] = useState<number | null>(null);
  const at = (i: number): number => progress?.[i] ?? rows[i]?.start ?? 0;
  const advance = (i: number) => {
    setProgress(rows.map((row, j) => Math.min(row.total, at(j) + (j === i ? 1 : 0))));
    setLast(i);
  };
  const active = rows[last ?? 0];
  const activeAt = at(last ?? 0);
  if (!active) return null;
  const done = activeAt >= active.total;
  return (
    <Box style={s.stage} testID="welcome-demo">
      <Box style={s.window}>
        <Text style={s.windowName}>In progress</Text>
        <Box as="ul" style={s.list}>
          {rows.map((row, i) => (
            <LibraryRow key={i} id={`demo-${i}`} title={row.title.title} cover={row.title.cover} unit={row.unit} progress={at(i)} total={row.total} onAdvance={() => advance(i)} last={i === rows.length - 1} />
          ))}
        </Box>
      </Box>
      <Box style={s.window} testID="welcome-record">
        <Box style={s.recordHead}>
          <Text style={s.windowName}>The record in your account</Text>
          <Text style={s.recordKind}>app.peakfiction.entry</Text>
        </Box>
        <Box style={s.fields}>
          <Box style={s.field}><Text style={s.fieldName}>Title</Text><Text style={s.fieldValue} numberOfLines={1}>{active.title.title}</Text></Box>
          <Box style={s.field}><Text style={s.fieldName}>Status</Text><Text style={done && last !== null ? s.fieldChanged : s.fieldValue}>{done ? 'Completed' : 'In progress'}</Text></Box>
          <Box style={s.field}><Text style={s.fieldName}>Progress</Text><Text style={last !== null ? s.fieldChanged : s.fieldValue} testID="welcome-record-progress">{`${activeAt} of ${active.total} ${active.unit}s`}</Text></Box>
        </Box>
        {last === null
          ? <Text style={s.hint}>Count an episode above and watch this change.</Text>
          : <Text style={s.saved} live="polite">This is what one tap saves. Sign in and it goes to your account for real.</Text>}
      </Box>
    </Box>
  );
}

/** Nine covers in, one title out: the 3x3 page in small. */
export function GridArt({ shown }: { shown: { anime: Shown[]; manga: Shown[] } }) {
  const s = useStyles(artStyles);
  const nine = shown.anime.slice(3, 12);
  const pick = shown.anime[12] ?? shown.anime[0];
  const [a, b] = [nine[0], nine[4]];
  if (!pick || !a || !b) return null;
  return (
    <Box style={s.stage} testID="welcome-grid">
      <Box style={s.duo}>
        <Box style={s.duoPart}>
          <Box style={s.window}>
            <Text style={s.windowName}>My 3x3</Text>
            <Box style={s.grid} hidden>
              {[0, 1, 2].map((r) => (
                <Box key={r} style={s.gridRow}>
                  {nine.slice(r * 3, r * 3 + 3).map((title, i) => <Box key={i} style={s.cell}><CoverArt title={title.title} src={title.cover} size="fill" /></Box>)}
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
        <Box style={s.duoPart}>
          <Box style={s.window}>
            <Text style={s.pickLabel}>Try this next</Text>
            <Box style={s.pick}>
              <CoverArt title={pick.title} src={pick.cover} size="sm" />
              <Box style={s.pickText}>
                <Text style={s.pickTitle} numberOfLines={2}>{pick.title}</Text>
                <Text style={s.pickWhy}>{titleMeta({ ...pick, id: 0, key: '', nativeTitle: null, totalFinal: true, volumes: null })}</Text>
              </Box>
            </Box>
            <Text style={s.pickWhy}>{`Picked because ${a.title} and ${b.title} are on your grid.`}</Text>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

/** A question to an AI agent and what it can answer once it reads the library. */
export function AgentArt({ shown }: { shown: { anime: Shown[]; manga: Shown[] } }) {
  const s = useStyles(artStyles);
  const [loved, , , , current, next] = shown.manga;
  if (!loved || !current || !next) return null;
  return (
    <Box style={s.stage} testID="welcome-agent">
      <Box style={s.chat}>
        <Box style={s.asked}><Text style={s.askedText}>What should I read next?</Text></Box>
        <Text style={s.looked}>Read your library and your recommendations on Peak Fiction</Text>
        <Box style={s.answer}>
          <Text style={s.answerText}>{`You gave ${loved.title} a 10 and you are partway through ${current.title}. This one fits both:`}</Text>
          <Box style={s.suggestion}>
            <CoverArt title={next.title} src={next.cover} size="xs" />
            <Box style={s.suggestionText}>
              <Text style={s.pickTitle} numberOfLines={1}>{next.title}</Text>
              <Text style={s.pickWhy}>{titleMeta({ ...next, id: 0, key: '', nativeTitle: null, totalFinal: true, volumes: null })}</Text>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

/** Two rows of the feed, as the people you follow on Bluesky would fill it. The people are made up. */
export function FeedArt({ shown }: { shown: { anime: Shown[]; manga: Shown[] } }) {
  const s = useStyles(artStyles);
  const [, watched] = shown.anime;
  const reading = shown.manga[6];
  if (!watched || !reading) return null;
  const meta = (title: Shown): string => titleMeta({ ...title, id: 0, key: '', nativeTitle: null, totalFinal: true, volumes: null });
  return (
    <Box style={s.stage} testID="welcome-feed">
      <Box style={s.window}>
        <Box as="ul" style={s.list}>
          <FeedItem id="demo-a" who="Mika" did="finished" when="2h" title={watched.title} cover={watched.cover} meta={meta(watched)} score={10} excerpt="I did not expect the last ten episodes to land like that." inLibrary following />
          <FeedItem id="demo-b" who="Jun" did="started reading" when="5h" title={reading.title} cover={reading.cover} meta={meta(reading)} score={9} inLibrary following last />
        </Box>
      </Box>
    </Box>
  );
}

const SOURCES: ReadonlyArray<{ name: string; how: string }> = [
  { name: 'MyAnimeList', how: 'Your export file' },
  { name: 'AniList', how: 'Your username' },
  { name: 'Kitsu', how: 'Your username' },
  { name: 'Crunchyroll', how: 'Browser extension' },
  { name: 'Netflix', how: 'Browser extension' },
];

/** The places a list can come from, and what each one asks for. */
export function ImportArt() {
  const s = useStyles(artStyles);
  return (
    <Box style={s.stage} testID="welcome-import">
      <Box style={s.window}>
        <Text style={s.windowName}>Import from</Text>
        <Box as="ul" style={s.list}>
          {SOURCES.map((source, i) => (
            <Box as="li" key={source.name} style={i === SOURCES.length - 1 ? s.sourceLast : s.source}>
              <Text style={s.sourceName}>{source.name}</Text>
              <Text style={s.sourceHow}>{source.how}</Text>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
