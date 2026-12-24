'use client';
import { useState } from 'react';
import { Button } from '../../components/Button/Button';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { Page } from '../../components/Page/Page';
import { Panel } from '../../components/Panel/Panel';
import { PickRow } from '../../components/PickRow/PickRow';
import { SearchField } from '../../components/SearchField/SearchField';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { Tabs } from '../../components/Tabs/Tabs';
import { useAppData, useLoad, useMyLibrary } from '../../data/AppData';
import { ApiError } from '../../data/client';
import type { AiUse, GridAnswer, LibraryItem } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './GridScreen.styles';

type Media = 'anime' | 'manga';
const SIZE = 9;
const MEDIA: ReadonlyArray<{ key: Media; label: string }> = [{ key: 'anime', label: 'Anime' }, { key: 'manga', label: 'Manga' }];
// Kept while the app is open, so a look at the recommended title and back does not empty the board.
const kept: { media: Media; chosen: Record<Media, number[]> } = { media: 'anime', chosen: { anime: [], manga: [] } };

function Option({ item, picked, full, onPress }: { item: LibraryItem; picked: boolean; full: boolean; onPress: () => void }) {
  const s = useStyles(styles, { picked });
  const t = item.title;
  const how = item.entry.status === 'completed' ? 'Finished' : 'Under way';
  return (
    <Box as="li">
      <Pressable style={s.option} onPress={onPress} disabled={full && !picked} pressed={picked} label={picked ? `Take ${t.title} off the board` : `Put ${t.title} on the board`} testID={`grid-option-${t.id}`}>
        <CoverArt title={t.title} src={t.cover} size="xs" />
        <Box style={s.optionBody}>
          <Text style={s.optionTitle} numberOfLines={1}>{t.title}</Text>
          <Text style={s.optionMeta} numberOfLines={1}>{[how, item.entry.score !== null ? `you gave it ${item.entry.score}` : null].filter(Boolean).join(' · ')}</Text>
        </Box>
        {picked ? <Text style={s.optionMark}>On the board</Text> : null}
      </Pressable>
    </Box>
  );
}

/** Says who chooses and how many AI picks are left, before anyone runs into the limit. */
function aiNote(ai: AiUse): string | null {
  if (!ai.enabled) return null;
  if (ai.limit === null) return 'An AI model makes the final choice from Peak Fiction\u2019s shortlist. It sees the names of your nine, nothing about you.';
  const left = Math.max(0, ai.limit - ai.used);
  if (left === 0) return `You have used today\u2019s ${ai.limit} AI picks. You can keep going: picks now come from Peak Fiction\u2019s own model, and AI picks are back tomorrow.`;
  return `${left} of ${ai.limit} AI picks left today. After that you can keep going with Peak Fiction\u2019s own model. The AI sees the names of your nine, nothing about you.`;
}

/**
 * My 3x3: put nine anime or nine manga from your own library on a board and get one title
 * to try next. Asking again gives another.
 */
export function GridScreen({ topInset, onBack }: { topInset?: number; /** Phone app: shows a Back button. */ onBack?: () => void }) {
  const s = useStyles(styles, { picked: false });
  const { client, viewer } = useAppData();
  const library = useMyLibrary();
  const [media, setMedia] = useState<Media>(kept.media);
  const [chosen, setChosen] = useState<number[]>(kept.chosen[kept.media]);
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState<GridAnswer | null>(null);
  const [seen, setSeen] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const noun = media === 'anime' ? 'anime' : 'manga';
  const aiLoaded = useLoad(() => (viewer ? client.gridAi() : Promise.resolve<AiUse>({ enabled: false, used: 0, limit: null })), [viewer?.did ?? null]);
  // The latest answer carries the freshest count.
  const ai = answer?.ai ?? (aiLoaded.state === 'done' ? aiLoaded.data : null);
  const note = ai ? aiNote(ai) : null;

  const reset = () => { setAnswer(null); setSeen([]); setProblem(null); };
  const change = (next: number[]) => { kept.chosen[media] = next; setChosen(next); reset(); };
  const switchTo = (next: Media) => { kept.media = next; setMedia(next); setChosen(kept.chosen[next]); setQuery(''); reset(); };

  // Only what you have finished or are on now: a 3x3 is made of things you know.
  const mine = library.state === 'done' ? library.data.filter((i) => i.title.media === media && (i.entry.status === 'completed' || i.entry.status === 'inProgress')) : [];
  const byId = new Map(mine.map((i) => [i.title.id, i]));
  const onBoard = chosen.filter((id) => byId.has(id));
  const full = onBoard.length >= SIZE;
  const wanted = query.trim().toLowerCase();
  const options = mine
    .filter((i) => !wanted || i.title.title.toLowerCase().includes(wanted) || (i.title.nativeTitle?.text.toLowerCase().includes(wanted) ?? false))
    .sort((a, b) => (b.entry.score ?? 0) - (a.entry.score ?? 0) || a.title.title.localeCompare(b.title.title));
  const toggle = (id: number) => change(onBoard.includes(id) ? onBoard.filter((x) => x !== id) : full ? onBoard : [...onBoard, id]);
  const fillBest = () => change([...onBoard, ...options.map((o) => o.title.id).filter((id) => !onBoard.includes(id))].slice(0, SIZE));

  const ask = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const next = await client.grid(media, onBoard, seen);
      setAnswer(next);
      if (next.pick) setSeen([...seen, next.pick.title.id]);
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'That did not work. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  const cells = Array.from({ length: SIZE }, (_, i) => (onBoard[i] !== undefined ? byId.get(onBoard[i]) ?? null : null));
  return (
    <Page testID="screen-grid" topInset={topInset}>
      <Box style={s.back}>
        {onBack
          ? <Button variant="ghost" size="sm" onPress={onBack} testID="back">Back</Button>
          : <Button variant="ghost" size="sm" href="/discover" testID="back-discover">Discover</Button>}
      </Box>
      <Box style={s.head}>
        <Text as="h1" style={s.title}>My 3x3</Text>
        <Text as="p" style={s.lead}>Nine you love go in. One to try next comes out.</Text>
      </Box>
      {viewer === null ? (
        <Panel title="Sign in to build yours" body="A 3x3 is made from your own library: what you have finished or are on now." action={<Button size="sm" href="/more" testID="grid-sign-in">Sign in</Button>} />
      ) : (
        <>
          <Tabs items={MEDIA} selected={media} onSelect={switchTo} label="Build it from anime or manga" />
          {viewer === undefined || library.state === 'loading' ? <Skeleton kind="rows" count={6} cover="sm" label="Loading your library" testID="grid-loading" /> : null}
          {library.state === 'error' ? <Text as="p" style={s.note}>{library.message}</Text> : null}
          {viewer && library.state === 'done' ? (
            <Box style={s.columns}>
              <Box style={s.main}>
                {/* Above the board: on a phone the board fills the screen, and these are what you need first. */}
                <Box style={s.actions}>
                  <Button onPress={() => void ask()} disabled={!full || busy} testID="grid-ask">{busy ? 'Choosing' : answer ? 'Another one' : 'Recommend me one'}</Button>
                  {!full && mine.length >= SIZE ? <Button variant="secondary" onPress={fillBest} testID="grid-fill">Fill with my top rated</Button> : null}
                  {onBoard.length > 0 ? <Button variant="ghost" onPress={() => change([])} testID="grid-clear">Clear</Button> : null}
                  <Text style={s.count} live="polite" testID="grid-count">{`${onBoard.length} of ${SIZE}`}</Text>
                </Box>
                <Box style={s.board} testID="grid-board" label={`Your nine ${noun}`}>
                  {[0, 1, 2].map((row) => (
                    <Box key={row} style={s.row}>
                      {cells.slice(row * 3, row * 3 + 3).map((item, col) => (
                        item ? (
                          <Pressable key={item.title.id} style={s.cell} onPress={() => toggle(item.title.id)} label={`Take ${item.title.title} off the board`} testID={`grid-cell-${row * 3 + col}`}>
                            <CoverArt title={item.title.title} src={item.title.cover} size="fill" />
                            <Text style={s.cellName} numberOfLines={1}>{item.title.title}</Text>
                          </Pressable>
                        ) : (
                          <Box key={`empty-${col}`} style={s.cell} testID={`grid-cell-${row * 3 + col}`}>
                            <Box style={s.empty}><Text style={s.emptyMark}>{String(row * 3 + col + 1)}</Text></Box>
                            <Text style={s.cellName} numberOfLines={1}>{' '}</Text>
                          </Box>
                        )
                      ))}
                    </Box>
                  ))}
                </Box>
                {note ? <Text as="p" style={s.note} testID="grid-ai">{note}</Text> : null}
                {mine.length < SIZE ? (
                  <Text as="p" style={s.note} testID="grid-too-few">{`A 3x3 needs nine ${noun} you have finished or are on now. You have ${mine.length}. Add a few more from Search and come back.`}</Text>
                ) : null}
                {problem ? <Text as="p" style={s.note} live="assertive" testID="grid-problem">{problem}</Text> : null}
                {answer ? (
                  answer.pick ? (
                    <Box style={s.answer} testID="grid-answer">
                      <Text style={s.answerLabel}>{media === 'anime' ? 'Watch this next' : 'Read this next'}</Text>
                      <PickRow as="div" pick={answer.pick} cover="md" last />
                      <Text style={s.count} testID="grid-model">{answer.model !== 'peak' ? 'Chosen by AI' : 'Chosen by Peak Fiction\u2019s own model'}</Text>
                    </Box>
                  ) : (
                    <Text as="p" style={s.note} testID="grid-none">That is everything close to these nine. Swap a few and ask again.</Text>
                  )
                ) : null}
              </Box>
              <Box style={s.side}>
                <Section title={media === 'anime' ? 'Your anime' : 'Your manga'}>
                  <SearchField value={query} onChangeText={setQuery} label={`Find one of your ${noun}`} placeholder={`Find one of your ${noun}`} testID="grid-find" />
                  {options.length === 0 && mine.length > 0 ? <Text as="p" style={s.note}>None of yours match that.</Text> : null}
                  <Box as="ul" style={s.list} testID="grid-options">
                    {options.slice(0, 80).map((item) => <Option key={item.title.id} item={item} picked={onBoard.includes(item.title.id)} full={full} onPress={() => toggle(item.title.id)} />)}
                  </Box>
                  {options.length > 80 ? <Text as="p" style={s.note}>{`Showing your top 80 of ${options.length}. Type a name to find the rest.`}</Text> : null}
                </Section>
              </Box>
            </Box>
          ) : null}
        </>
      )}
    </Page>
  );
}
