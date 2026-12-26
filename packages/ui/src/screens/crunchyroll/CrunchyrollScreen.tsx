'use client';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { ErrorPanel } from '../../components/ErrorPanel/ErrorPanel';
import { Page } from '../../components/Page/Page';
import { Panel } from '../../components/Panel/Panel';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { scoreWord } from '../../components/Score/Score';
import { statusWord } from '../../components/Status/status';
import { useToast } from '../../components/Toast/Toast';
import { useAppData } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { titleHref } from '../../data/format';
import type { CrunchyMatch, CrunchyPreview } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { FilePicker } from '../../primitives/FilePicker';
import { Hover } from '../../primitives/Hover';
import { listenForExtension } from '../../primitives/inbox';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './CrunchyrollScreen.styles';

type State =
  | { kind: 'waiting' }
  | { kind: 'matching' }
  | { kind: 'preview'; preview: CrunchyPreview }
  | { kind: 'saving'; total: number; done: number }
  | { kind: 'done'; saved: number; failed: number }
  | { kind: 'error'; message: string };

/** How many matches the preview shows before "Show more". */
const FIRST = 20;
const STEPS = [
  'Add the Peak Fiction extension to Chrome.',
  'Open crunchyroll.com and sign in there.',
  'Click the extension, then "Sync my history with Peak Fiction". You land back here with a preview.',
];

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
type RowProps = { match: CrunchyMatch; score: number | null; onScore: (score: number | null) => void; onRemove: () => void; busy: boolean };

/** One show from the history: what will be saved, a score to give it, and a way to leave it out. */
function MatchRow({ match, score, onScore, onRemove, busy }: RowProps) {
  const s = useStyles(styles);
  const { client } = useAppData();
  const t = match.title;
  const [open, setOpen] = useState(false);
  // undefined: not asked yet. null: asked, and there is none.
  const [about, setAbout] = useState<string | null | undefined>(undefined);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A pointer passing over a long list should not ask for every title: wait until it rests on one.
  const show = (on: boolean) => {
    if (wait.current) clearTimeout(wait.current);
    if (!on) { setOpen(false); return; }
    wait.current = setTimeout(() => {
      setOpen(true);
      if (about === undefined) client.title(t.id).then((found) => setAbout(found.title.description), () => setAbout(null));
    }, 350);
  };
  useEffect(() => () => { if (wait.current) clearTimeout(wait.current); }, []);
  const where = match.status === 'completed' ? statusWord('completed', 'anime') : `${statusWord(match.status, 'anime')}, episode ${match.progress}${t.total ? ` of ${t.total}` : ''}`;
  return (
    <Hover as="li" style={s.row} onChange={show} testID={`crunchy-match-${t.id}`}>
      <CoverArt title={t.title} src={t.cover} size="xs" />
      <Box style={s.rowBody}>
        <Pressable style={s.rowName} href={titleHref(t.id)}>
          <Text style={s.rowTitle} numberOfLines={1}>{t.title}</Text>
          <Text style={s.rowMeta} numberOfLines={1}>{`${where} · on Crunchyroll as ${match.from}`}</Text>
        </Pressable>
        {/* Only a show watched to the end gets a score here: judging one halfway is for later. */}
        {match.score !== null ? <Text style={s.rowMeta}>{`You scored it ${match.score}`}</Text> : match.status === 'completed' ? (
          <ChoiceGroup testID={`crunchy-score-${t.id}`}>
            {SCORES.map((n) => (
              <Choice key={n} shape="square" selected={score === n} onPress={() => onScore(score === n ? null : n)} label={`${n} out of 10, ${scoreWord(n)}, for ${t.title}`} testID={`crunchy-score-${t.id}-${n}`}>{String(n)}</Choice>
            ))}
          </ChoiceGroup>
        ) : null}
      </Box>
      <Box style={s.rowSide}>
        {match.action === 'keep' ? <Text style={s.rowMark}>Already yours</Text> : null}
        {match.action === 'update' ? <Text style={s.rowMark}>{`Was at episode ${match.was ?? 0}`}</Text> : null}
        <Button size="sm" variant="ghost" icon="close" onPress={onRemove} disabled={busy} label={`Leave out ${t.title}`} testID={`crunchy-remove-${t.id}`}>Remove</Button>
      </Box>
      {open ? (
        <Box style={s.about} testID={`crunchy-about-${t.id}`}>
          <Text style={s.aboutTitle}>{match.from}</Text>
          <Text style={s.aboutText} numberOfLines={8}>{about === undefined ? 'Loading the description' : about ?? 'No description for this one yet.'}</Text>
        </Box>
      ) : null}
    </Hover>
  );
}

/** Brings a Crunchyroll watch history in: the browser extension hands it over, the reader sees what matched, then confirms. */
export function CrunchyrollScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { client, viewer, libraryChanged } = useAppData();
  const toast = useToast();
  const [state, setState] = useState<State>({ kind: 'waiting' });
  const [showing, setShowing] = useState(FIRST);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [removed, setRemoved] = useState<ReadonlySet<number>>(new Set());
  // Shows that are already in the library and up to date stay folded away: a second run is a sync, and only what changed matters.
  const [showKept, setShowKept] = useState(false);
  const signedIn = Boolean(viewer);

  const match = (groups: unknown) => {
    setState({ kind: 'matching' });
    setShowing(FIRST);
    setScores({});
    setRemoved(new Set());
    setShowKept(false);
    client.previewCrunchyroll(groups).then(
      (preview) => setState({ kind: 'preview', preview }),
      (error: unknown) => setState({ kind: 'error', message: error instanceof ApiError ? error.message : 'We could not read that history. Try again.' }),
    );
  };
  // The extension hands the history to this page once the reader is signed in.
  useEffect(() => {
    if (!signedIn) return undefined;
    return listenForExtension('crunchyroll', (data) => setState((now) => { if (now.kind === 'waiting') match(data); return now; }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  const fromFile = (text: string) => {
    try {
      const parsed: unknown = JSON.parse(text);
      match(typeof parsed === 'object' && parsed !== null && 'groups' in parsed ? (parsed as { groups: unknown }).groups : parsed);
    } catch {
      setState({ kind: 'error', message: 'That file is not a history saved by the Peak Fiction extension.' });
    }
  };
  const save = (preview: CrunchyPreview) => {
    const items = toSave(preview);
    setState({ kind: 'saving', total: items.length, done: 0 });
    client.saveCrunchyroll(items, (done) => setState((now) => (now.kind === 'saving' ? { ...now, done } : now))).then(
      (result) => {
        libraryChanged();
        toast(`Saved ${result.saved} anime from Crunchyroll`);
        setState({ kind: 'done', saved: result.saved, failed: result.failed });
      },
      (error: unknown) => setState({ kind: 'error', message: error instanceof ApiError ? error.message : 'The import did not finish. Try again: nothing is doubled.' }),
    );
  };

  // What goes to the server: everything not removed that is new, moves forward, or was given a score here.
  const toSave = (from: CrunchyPreview) => from.matches
    .filter((m) => !removed.has(m.title.id) && (m.action !== 'keep' || (m.score === null && scores[m.title.id] !== undefined)))
    .map((m) => ({ titleId: m.title.id, status: m.status, progress: m.progress, score: m.score === null ? scores[m.title.id] ?? null : null }));
  const preview = state.kind === 'preview' ? state.preview : null;
  const listed = preview ? preview.matches.filter((m) => !removed.has(m.title.id)) : [];
  const scored = listed.filter((m) => m.score === null && scores[m.title.id] !== undefined).length;
  const fresh = listed.filter((m) => m.action === 'add');
  const moved = listed.filter((m) => m.action === 'update');
  const kept = listed.length - fresh.length - moved.length;
  const changes = preview ? toSave(preview).length : 0;
  const visible = showKept ? listed : listed.filter((m) => m.action !== 'keep');
  const differ = fresh.length + moved.length;
  return (
    <Page testID="screen-crunchyroll" topInset={topInset}>
      <Box style={s.back}><Button variant="ghost" size="sm" href="/more" testID="back-more">More</Button></Box>
      <Box style={s.main}>
        <Box style={s.head}>
          <Text as="h1" style={s.title}>Import from Crunchyroll</Text>
          <Text as="p" style={s.lead}>Bring over what you watched there: which shows, how far you got, and what you finished. Crunchyroll keeps no scores, so those stay empty for you to fill in. Run it again any time: only what is new or changed shows up.</Text>
        </Box>
        {viewer === undefined ? <Skeleton kind="rows" count={3} cover="xs" label="Loading" /> : null}
        {viewer === null ? <Panel title="Sign in first" body="The import saves to your own account, so we need to know whose it is." action={<Button size="sm" href="/more" testID="crunchy-sign-in">Sign in</Button>} /> : null}

        {viewer && state.kind === 'waiting' ? (
          <>
            <Box style={s.steps} testID="crunchy-steps">
              {STEPS.map((step, i) => (
                <Box key={step} style={s.step}>
                  <Text style={s.stepMark}>{String(i + 1)}</Text>
                  <Text style={s.stepText}>{step}</Text>
                </Box>
              ))}
            </Box>
            <Text as="p" style={s.note}>Crunchyroll has no export of its own, so the extension reads your history in your own browser while you are signed in. Your Crunchyroll password never reaches us, and nothing is saved until you have seen the preview and said yes.</Text>
            <FilePicker accept=".json,application/json" onText={fromFile} onError={(message) => setState({ kind: 'error', message })} fallback={<Text style={s.note}>This import works in the web version, in Chrome.</Text>}>
              {(open) => (
                <Box style={s.actions}>
                  <Button size="sm" variant="secondary" icon="import" onPress={open} testID="crunchy-file">Choose a history file instead</Button>
                </Box>
              )}
            </FilePicker>
          </>
        ) : null}

        {state.kind === 'matching' ? <Skeleton kind="rows" count={6} cover="xs" label="Matching your history to our catalog" testID="crunchy-matching" /> : null}

        {state.kind === 'error' ? <ErrorPanel title="The import did not work" message={state.message} onRetry={() => setState({ kind: 'waiting' })} testID="crunchy-error" /> : null}

        {preview ? (
          <>
            <Section title="What we found">
              <Text style={s.strong} testID="crunchy-summary">{kept === 0 ? `${preview.matches.length} of ${preview.found} seasons matched` : differ === 0 ? 'Your library is up to date with Crunchyroll' : `${differ} new or changed since your library was last updated`}</Text>
              <Text as="p" style={s.note}>
                {changes === 0
                  ? 'Nothing to save: every show that matched is already in your library and at least as far along.'
                  : [
                    fresh.length > 0 ? `${fresh.length} will be added to My Fiction.` : '',
                    moved.length > 0 ? `${moved.length} you already have will move forward to where you are on Crunchyroll, keeping your score and review.` : '',
                    scored > 0 ? `${scored} get the score you gave here.` : 'Score the ones you finished as you go: tap a number, tap it again to clear.',
                    'Nothing is added twice.',
                  ].filter(Boolean).join(' ')}
              </Text>
              <Box as="ul" style={s.list} testID="crunchy-matches">
                {visible.slice(0, showing).map((m) => (
                  <MatchRow
                    key={m.title.id}
                    match={m}
                    busy={false}
                    score={scores[m.title.id] ?? null}
                    onScore={(n) => setScores((now) => { const next = { ...now }; if (n === null) delete next[m.title.id]; else next[m.title.id] = n; return next; })}
                    onRemove={() => setRemoved((now) => new Set(now).add(m.title.id))}
                  />
                ))}
              </Box>
              {visible.length > showing ? (
                <Box style={s.actions}><Button size="sm" variant="secondary" onPress={() => setShowing(showing + FIRST)} testID="crunchy-more">Show more</Button></Box>
              ) : null}
              {kept > 0 ? (
                <Box style={s.actions}>
                  <Text style={s.note} testID="crunchy-kept">{`${kept} already in your library and up to date.`}</Text>
                  <Button size="sm" variant="secondary" onPress={() => setShowKept(!showKept)} testID="crunchy-show-kept">{showKept ? 'Show less' : 'Show all'}</Button>
                </Box>
              ) : null}
              <Box style={s.actions}>
                {changes > 0 ? <Button onPress={() => save(preview)} testID="crunchy-save">{`Save ${changes} to My Fiction`}</Button> : null}
                <Button variant="ghost" onPress={() => setState({ kind: 'waiting' })} testID="crunchy-cancel">Cancel</Button>
              </Box>
              {removed.size > 0 ? (
                <Box style={s.actions}>
                  <Text style={s.note} testID="crunchy-removed">{`${removed.size} left out of this import.`}</Text>
                  <Button size="sm" variant="secondary" onPress={() => setRemoved(new Set())} testID="crunchy-restore">Put them back</Button>
                </Box>
              ) : null}
            </Section>
            {preview.unmatched.length > 0 ? (
              <Section title="Not matched">
                <Text as="p" style={s.note} testID="crunchy-unmatched">{`We only add a show when its name matches exactly, so a wrong one never lands in your library. These ${preview.found - preview.matches.length} did not: ${preview.unmatched.slice(0, 40).join(', ')}${preview.unmatched.length > 40 ? ', and more' : ''}. You can add them from Search.`}</Text>
              </Section>
            ) : null}
          </>
        ) : null}

        {state.kind === 'saving' ? (
          <Box style={s.saving} testID="crunchy-saving">
            <Text as="h2" style={s.strong}>Saving to your account</Text>
            <ProgressBar value={state.done} max={Math.max(state.total, 1)} label={`${state.done} of ${state.total} saved`} />
            <Text style={s.rowMeta} live="polite" testID="crunchy-saving-count">{`${state.done} of ${state.total} saved`}</Text>
            <Text as="p" style={s.note}>Keep this tab open. Each show is written to your own account, so a long history takes a minute. If it stops, run it again: nothing is doubled.</Text>
          </Box>
        ) : null}

        {state.kind === 'done' ? (
          <Section title="Done">
            <Text style={s.strong} live="polite" testID="crunchy-done">{`Saved ${state.saved} anime to My Fiction`}</Text>
            {state.failed > 0 ? <Text style={s.error}>{`${state.failed} could not be saved. Send your history again to retry them: nothing is doubled.`}</Text> : null}
            <Text as="p" style={s.note}>Score a few of them and Discover starts picking for your taste.</Text>
            <Box style={s.actions}>
              <Button size="sm" href="/my-fiction" testID="crunchy-open">Open My Fiction</Button>
              <Button size="sm" variant="secondary" href="/discover">See what to watch next</Button>
            </Box>
          </Section>
        ) : null}
      </Box>
    </Page>
  );
}
