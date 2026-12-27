'use client';
import { useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { Dialog } from '../../components/Dialog/Dialog';
import { useToast } from '../../components/Toast/Toast';
import { Field } from '../../components/Field/Field';
import { scoreWord } from '../../components/Score/Score';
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
import type { AiUse, GridAnswer, LibraryItem, PickedTitle } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './GridScreen.styles';

type Media = 'anime' | 'manga';
const SIZE = 9;
/** How many of your titles the side list shows before "Show more", and how many each press adds. */
const FIRST = 10;
type Only = 'all' | 'top' | 'completed' | 'inProgress';
const onlyChoices = (media: Media): ReadonlyArray<{ key: Only; label: string }> => [
  { key: 'all', label: 'All' },
  { key: 'top', label: 'Scored 8+' },
  { key: 'completed', label: 'Finished' },
  { key: 'inProgress', label: media === 'anime' ? 'Watching' : 'Reading' },
];
const MEDIA: ReadonlyArray<{ key: Media; label: string }> = [{ key: 'anime', label: 'Anime' }, { key: 'manga', label: 'Manga' }];
// Kept while the app is open, so a look at the recommended title and back does not empty the board.
const kept: { media: Media; chosen: Record<Media, number[]> } = { media: 'anime', chosen: { anime: [], manga: [] } };

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

/**
 * What to do about a pick without leaving the board: keep it for later, ask for another,
 * or, when it is already seen, say so and score it in a small window.
 */
function PickActions({ pick, media, choosing, onAnother }: { pick: PickedTitle; media: Media; choosing: boolean; onAnother: () => void }) {
  const s = useStyles(styles);
  const { client, libraryChanged } = useAppData();
  const toast = useToast();
  const [saved, setSaved] = useState<'planned' | 'completed' | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [rating, setRating] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const watch = media === 'anime';
  const title = pick.title;
  const save = async (status: 'planned' | 'completed') => {
    setBusy(true);
    setProblem(null);
    try {
      const done = status === 'completed';
      await client.saveEntry(title.id, { status, progress: done && title.total !== null ? title.total : 0, score: done ? score : null, review: done ? review.trim() || null : null });
      setSaved(status);
      setRating(false);
      toast(done ? `Saved ${title.title} as ${watch ? 'watched' : 'read'}` : `Added ${title.title} to your ${watch ? 'watch' : 'read'} list`);
      libraryChanged();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'That did not save. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Box style={s.pickActions} testID="grid-pick-actions">
        {saved === null ? (
          <>
            <Button size="sm" icon="plus" onPress={() => void save('planned')} disabled={busy} testID="grid-plan">{watch ? 'Add to watch list' : 'Add to read list'}</Button>
            <Button size="sm" variant="secondary" icon="check" onPress={() => setRating(true)} disabled={busy} testID="grid-seen">{watch ? 'Already watched it' : 'Already read it'}</Button>
          </>
        ) : (
          <Text style={s.done} live="polite" testID="grid-saved">{saved === 'planned' ? `On your ${watch ? 'watch' : 'read'} list in My Fiction.` : `Saved as ${watch ? 'watched' : 'read'} in My Fiction.`}</Text>
        )}
        <Button size="sm" variant={saved === null ? 'ghost' : 'secondary'} onPress={onAnother} disabled={choosing} testID="grid-another">{choosing ? 'Choosing' : 'Recommend another'}</Button>
      </Box>
      {problem && !rating ? <Text style={s.error} live="assertive" testID="grid-pick-problem">{problem}</Text> : null}
      <Dialog open={rating} onClose={() => setRating(false)} title={`${watch ? 'You watched' : 'You read'} ${title.title}`} testID="grid-rate">
        <Box style={s.group}>
          <Text as="h3" style={s.groupLabel}>Your score</Text>
          <ChoiceGroup testID="grid-score-picker">
            {SCORES.map((n) => (
              <Choice key={n} shape="square" selected={score === n} onPress={() => setScore(score === n ? null : n)} label={`${n} out of 10, ${scoreWord(n)}`} testID={`grid-score-${n}`}>{String(n)}</Choice>
            ))}
          </ChoiceGroup>
          <Text style={s.hint} live="polite">{score ? `${score} · ${scoreWord(score)}` : 'No score. Tap a number, tap it again to clear.'}</Text>
        </Box>
        <Box style={s.group}>
          <Text as="h3" style={s.groupLabel}>Review</Text>
          <Field multiline value={review} onChangeText={setReview} label="Your review" placeholder="What did you think? Optional." maxLength={5000} testID="grid-review" />
          <Text style={s.hint}>Public. Saved to your own account as finished, with your score.</Text>
        </Box>
        {problem ? <Text style={s.error} live="assertive" testID="grid-rate-problem">{problem}</Text> : null}
        <Box style={s.actions}>
          <Button onPress={() => void save('completed')} disabled={busy} testID="grid-rate-save">{busy ? 'Saving' : 'Save to My Fiction'}</Button>
          <Button variant="ghost" onPress={() => setRating(false)} disabled={busy} testID="grid-rate-cancel">Cancel</Button>
        </Box>
      </Dialog>
    </>
  );
}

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
function GridPage({ topInset, onBack }: { topInset?: number; /** Phone app: shows a Back button. */ onBack?: () => void }) {
  const s = useStyles(styles, { picked: false });
  const { client, viewer } = useAppData();
  const [media, setMedia] = useState<Media>(kept.media);
  const library = useMyLibrary(media);
  const [chosen, setChosen] = useState<number[]>(kept.chosen[kept.media]);
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState<Only>('all');
  const [showing, setShowing] = useState(FIRST);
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
  const switchTo = (next: Media) => { kept.media = next; setMedia(next); setChosen(kept.chosen[next]); setQuery(''); setOnly('all'); setShowing(FIRST); reset(); };

  // Only what you have finished or are on now: a 3x3 is made of things you know.
  const mine = library.state === 'done' ? library.data.filter((i) => i.title.media === media && (i.entry.status === 'completed' || i.entry.status === 'inProgress')) : [];
  const byId = new Map(mine.map((i) => [i.title.id, i]));
  const onBoard = chosen.filter((id) => byId.has(id));
  const full = onBoard.length >= SIZE;
  const wanted = query.trim().toLowerCase();
  const options = mine
    .filter((i) => !wanted || i.title.title.toLowerCase().includes(wanted) || (i.title.nativeTitle?.text.toLowerCase().includes(wanted) ?? false))
    .filter((i) => only === 'all' || (only === 'top' ? (i.entry.score ?? 0) >= 8 : i.entry.status === only))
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
                {/* Under the board, like every other set of actions: first fill it, then ask. */}
                <Box style={s.actions}>
                  <Button onPress={() => void ask()} disabled={!full || busy} testID="grid-ask">{busy ? 'Choosing' : answer ? 'Another one' : 'Recommend me one'}</Button>
                  {!full && mine.length >= SIZE ? <Button variant="secondary" onPress={fillBest} testID="grid-fill">Fill with my top rated</Button> : null}
                  {onBoard.length > 0 ? <Button variant="ghost" onPress={() => change([])} testID="grid-clear">Clear</Button> : null}
                  <Text style={s.count} live="polite" testID="grid-count">{`${onBoard.length} of ${SIZE}`}</Text>
                </Box>
                {note ? <Text as="p" style={s.note} testID="grid-ai">{note}</Text> : null}
                {mine.length < SIZE ? (
                  <Text as="p" style={s.note} testID="grid-too-few">{`A 3x3 needs nine ${noun} you have finished or are on now. You have ${mine.length}. Add a few more from Search and come back.`}</Text>
                ) : null}
                {problem ? <Text as="p" style={s.note} live="assertive" testID="grid-problem">{problem}</Text> : null}
                {busy ? (
                  <Box style={s.answer} testID="grid-choosing">
                    <Text style={s.answerLabel}>{answer ? 'Choosing another' : 'Choosing one for you'}</Text>
                    <Skeleton kind="rows" count={1} cover="md" label="Choosing one for you" />
                  </Box>
                ) : answer ? (
                  answer.pick ? (
                    <Box style={s.answer} testID="grid-answer">
                      <Text style={s.answerLabel}>{media === 'anime' ? 'Watch this next' : 'Read this next'}</Text>
                      <PickRow as="div" pick={answer.pick} cover="md" last />
                      <PickActions key={answer.pick.title.id} pick={answer.pick} media={media} choosing={busy} onAnother={() => void ask()} />
                      <Text style={s.count} testID="grid-model">{answer.model !== 'peak' ? 'Chosen by AI' : 'Chosen by Peak Fiction\u2019s own model'}</Text>
                    </Box>
                  ) : (
                    <Text as="p" style={s.note} testID="grid-none">That is everything close to these nine. Swap a few and ask again.</Text>
                  )
                ) : null}
              </Box>
              <Box style={s.side}>
                <Section title={media === 'anime' ? 'Your anime' : 'Your manga'}>
                  <Box style={s.finder}>
                  <SearchField value={query} onChangeText={(text) => { setQuery(text); setShowing(FIRST); }} label={`Find one of your ${noun}`} placeholder={`Find one of your ${noun}`} testID="grid-find" />
                  <ChoiceGroup testID="grid-only">
                    {onlyChoices(media).map((c) => <Choice key={c.key} selected={only === c.key} onPress={() => { setOnly(c.key); setShowing(FIRST); }} testID={`grid-only-${c.key}`}>{c.label}</Choice>)}
                  </ChoiceGroup>
                  {options.length === 0 && mine.length > 0 ? <Text as="p" style={s.note} testID="grid-no-match">None of yours match that.</Text> : null}
                  <Box as="ul" style={s.list} testID="grid-options">
                    {options.slice(0, showing).map((item) => <Option key={item.title.id} item={item} picked={onBoard.includes(item.title.id)} full={full} onPress={() => toggle(item.title.id)} />)}
                  </Box>
                  {options.length > showing ? (
                    <Box style={s.actions}>
                      <Button size="sm" variant="secondary" onPress={() => setShowing(showing + FIRST)} testID="grid-more">Show more</Button>
                      <Text style={s.count} testID="grid-shown">{`${showing} of ${options.length}`}</Text>
                    </Box>
                  ) : null}
                  </Box>
                </Section>
              </Box>
            </Box>
          ) : null}
        </>
      )}
    </Page>
  );
}

/** Only for someone signed in: everyone else gets the welcome page. */
export const GridScreen = signedInOnly(GridPage);
