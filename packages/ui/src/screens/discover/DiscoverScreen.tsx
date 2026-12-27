'use client';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Challenge } from '../../components/Challenge/Challenge';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { ErrorPanel } from '../../components/ErrorPanel/ErrorPanel';
import { GridTeaser } from '../../components/GridTeaser/GridTeaser';
import { Page } from '../../components/Page/Page';
import { PickRow } from '../../components/PickRow/PickRow';
import { RankRow } from '../../components/RankRow/RankRow';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { Tabs } from '../../components/Tabs/Tabs';
import { useAppData, useLoad } from '../../data/AppData';
import { titleHref, titleMeta } from '../../data/format';
import type { PickedTitle, Recommendations } from '../../data/types';
import { useBreakpoint } from '../../engine/useBreakpoint';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './DiscoverScreen.styles';

type Media = 'anime' | 'manga';
const MEDIA: ReadonlyArray<{ key: Media; label: string }> = [{ key: 'anime', label: 'Anime' }, { key: 'manga', label: 'Manga' }];
/** The genres offered as filters. The server knows the same list (PICK_GENRES). */
const GENRES: ReadonlyArray<{ key: string; label: string }> = [
  ['action', 'Action'], ['adventure', 'Adventure'], ['comedy', 'Comedy'], ['drama', 'Drama'], ['fantasy', 'Fantasy'], ['romance', 'Romance'], ['sci-fi', 'Sci-fi'], ['slice of life', 'Slice of life'],
  ['mystery', 'Mystery'], ['psychological', 'Psychological'], ['supernatural', 'Supernatural'], ['horror', 'Horror'], ['thriller', 'Thriller'], ['sports', 'Sports'], ['historical', 'Historical'], ['music', 'Music'],
].map(([key, label]) => ({ key: key as string, label: label as string }));
const SHORT = 6;
// What the reader last chose, so coming back from a title shows the same list.
const lastPick: { media: Media; genre: string | null; finished: boolean } = { media: 'anime', genre: null, finished: false };

/** Says where the list comes from, and what would make it better. */
function stageNote(r: Recommendations, media: Media, signedIn: boolean): string | null {
  const verb = media === 'anime' ? 'watch' : 'read';
  if (!signedIn) return `The best loved ${media}, by what people on other sites score it. Sign in and score a few titles to get picks made for you.`;
  if (r.stage === 'start') return `Not enough to go on yet, so these are the best loved ${media}. Score ${Math.max(1, 3 - r.signals)} more ${r.signals === 2 ? 'title' : 'titles'} you have finished and this list starts to follow your taste.`;
  if (r.stage === 'warming') return `A first read of your taste, mixed with ${media} nearly everyone should ${verb}. It sharpens as you score more: ${r.signals} of ${r.needed} so far.`;
  return null;
}

function ForYou() {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  const wide = useBreakpoint() === 'lg';
  const [media, setMedia] = useState<Media>(lastPick.media);
  const [genre, setGenre] = useState<string | null>(lastPick.genre);
  const [finished, setFinished] = useState(lastPick.finished);
  const [allGenres, setAllGenres] = useState(false);
  // The common ones first; the rest behind "More", unless one of them is the one chosen.
  const genres = allGenres || GENRES.slice(SHORT).some((g) => g.key === genre) ? GENRES : GENRES.slice(0, SHORT);
  const pick = (next: Partial<typeof lastPick>) => {
    Object.assign(lastPick, next);
    setMedia(lastPick.media);
    setGenre(lastPick.genre);
    setFinished(lastPick.finished);
  };
  const who = viewer === undefined ? 'unknown' : viewer ? viewer.did : 'nobody';
  const loaded = useLoad(
    () => client.recommend({ media, genre, finished }, libraryVersion || undefined),
    [media, genre, finished, who, libraryVersion],
    `recommend:${who}:${media}:${genre ?? ''}:${finished}`,
  );
  const data = loaded.state === 'done' ? loaded.data : null;
  const tuned = data?.stage === 'tuned';
  const heading = tuned || data?.stage === 'warming' ? 'For you' : media === 'anime' ? 'Must watch' : 'Must read';
  const note = data ? stageNote(data, media, Boolean(viewer)) : null;
  const asked = `${who}:${media}:${genre ?? ''}:${finished}:${libraryVersion}`;
  // Picks come ten at a time. The pages after the first are kept here, and dropped when the question changes.
  const [extra, setExtra] = useState<{ asked: string; picks: PickedTitle[]; next: number | null; state: 'idle' | 'loading' | 'error' } | null>(null);
  useEffect(() => { setExtra(null); }, [asked]);
  const mine = extra && extra.asked === asked ? extra : null;
  const shown = data ? [...data.picks, ...(mine?.picks ?? [])] : [];
  const next = mine ? mine.next : data?.next ?? null;
  const showMore = () => {
    if (next === null || mine?.state === 'loading') return;
    const had = mine?.picks ?? [];
    setExtra({ asked, picks: had, next, state: 'loading' });
    client.recommend({ media, genre, finished, offset: next }, libraryVersion || undefined).then(
      (page) => setExtra((now) => (now && now.asked === asked ? { asked, picks: [...had, ...page.picks], next: page.next, state: 'idle' } : now)),
      () => setExtra((now) => (now && now.asked === asked ? { ...now, state: 'error' } : now)),
    );
  };
  return (
    <Section title={heading}>
      <Box style={s.filters}>
        <Box style={s.filterRow}>
          <Tabs items={MEDIA} selected={media} onSelect={(key) => pick({ media: key })} label="Recommend anime or manga" />
          <Choice selected={finished} onPress={() => pick({ finished: !finished })} label="Only show titles that have finished" testID="discover-finished">Finished only</Choice>
        </Box>
        <ChoiceGroup testID="discover-genres">
          <Choice selected={genre === null} onPress={() => pick({ genre: null })}>Any genre</Choice>
          {genres.map((g) => <Choice key={g.key} selected={genre === g.key} onPress={() => pick({ genre: genre === g.key ? null : g.key })} testID={`genre-${g.key}`}>{g.label}</Choice>)}
          {!allGenres ? <Choice selected={false} onPress={() => setAllGenres(true)} label="Show every genre" testID="discover-more-genres">More</Choice> : null}
        </ChoiceGroup>
      </Box>
      {note ? <Text as="p" style={s.note} testID="discover-stage">{note}</Text> : null}
      {loaded.state === 'loading' ? <Skeleton kind="rows" count={5} cover={wide ? 'md' : 'feed'} label="Finding titles for you" testID="discover-picks-loading" /> : null}
      {loaded.state === 'error' ? <Box style={s.failed}><ErrorPanel title="The picks did not load" message={loaded.message} onRetry={loaded.reload} testID="discover-picks-error" /></Box> : null}
      {data && data.picks.length === 0 ? <Text as="p" style={s.note} testID="discover-picks-empty">Nothing fits these filters. Try another genre.</Text> : null}
      {shown.length > 0 ? (
        <Box as="ul" style={s.list} testID="discover-picks">
          {shown.map((p, i) => <PickRow key={p.title.id} pick={p} show="about" cover={wide ? 'md' : 'feed'} last={i === shown.length - 1} />)}
        </Box>
      ) : null}
      {mine?.state === 'loading' ? <Skeleton kind="rows" count={3} cover={wide ? 'md' : 'feed'} label="Finding more titles" testID="discover-more-loading" /> : null}
      {mine?.state === 'error' ? <Text as="p" style={s.note} testID="discover-more-error">Could not load more. Try again.</Text> : null}
      {data && next !== null && mine?.state !== 'loading' ? (
        <Box style={s.more}><Button size="sm" variant="secondary" onPress={showMore} testID="discover-more">Show more</Button></Box>
      ) : null}
    </Section>
  );
}

/** Everything Discover showed before picks existed: the challenge, the season, and what people here add and rate. */
function Lists() {
  const s = useStyles(styles);
  const { client, libraryVersion } = useAppData();
  const loaded = useLoad(() => client.discover(libraryVersion || undefined), [libraryVersion], 'discover');
  const people = (n: number): string => `${n} ${n === 1 ? 'person' : 'people'}`;
  return (
    <>
      <Challenge narrow />
      {loaded.state === 'loading' ? <Section title="This season"><Skeleton kind="rows" count={6} label="Loading the lists" testID="discover-loading" /></Section> : null}
      {loaded.state === 'error' ? <Text as="p" style={s.note} testID="discover-error">{loaded.message}</Text> : null}
      {loaded.state === 'done' ? (
        <>
          <Section title={`Airing in ${loaded.data.season.label}`}>
            {loaded.data.season.titles.length === 0 ? (
              <Text as="p" style={s.note}>No anime listed for this season yet.</Text>
            ) : (
              <Box as="ul" style={s.list} testID="discover-season">
                {loaded.data.season.titles.map((t, i) => <RankRow key={t.id} rank={i + 1} title={t.title} cover={t.cover} meta={titleMeta(t)} href={titleHref(t.id)} />)}
              </Box>
            )}
          </Section>
          <Section title="Most added on Peak Fiction">
            {loaded.data.popular.length === 0 ? (
              <Text as="p" style={s.note}>Nobody has added anything yet. The first titles people add show up here.</Text>
            ) : (
              <Box as="ul" style={s.list} testID="discover-popular">
                {loaded.data.popular.map((p, i) => (
                  <RankRow key={p.title.id} rank={i + 1} title={p.title.title} cover={p.title.cover} href={titleHref(p.title.id)} meta={[people(p.readers), p.average !== null ? `average ${p.average}` : null].filter(Boolean).join(' · ')} />
                ))}
              </Box>
            )}
          </Section>
          {loaded.data.peak.length > 0 ? (
            <Section title="Most rated Peak fiction">
              <Box as="ul" style={s.list} testID="discover-peak">
                {loaded.data.peak.map((p, i) => <RankRow key={p.title.id} rank={i + 1} title={p.title.title} cover={p.title.cover} href={titleHref(p.title.id)} meta={people(p.readers)} />)}
              </Box>
            </Section>
          ) : null}
        </>
      ) : null}
    </>
  );
}

function DiscoverPage({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  return (
    <Page testID="screen-discover" topInset={topInset}>
      <Text as="h1" style={s.title}>Discover</Text>
      <Box style={s.columns}>
        <Box style={s.main}>
          <GridTeaser />
          <ForYou />
        </Box>
        <Box style={s.rail}><Lists /></Box>
      </Box>
    </Page>
  );
}

/** Only for someone signed in: everyone else gets the welcome page. */
export const DiscoverScreen = signedInOnly(DiscoverPage);
