'use client';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { ErrorPanel } from '../../components/ErrorPanel/ErrorPanel';
import { Page } from '../../components/Page/Page';
import { Panel } from '../../components/Panel/Panel';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { statusWord } from '../../components/Status/status';
import { useToast } from '../../components/Toast/Toast';
import { useAppData } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { titleHref } from '../../data/format';
import type { CrunchyMatch, CrunchyPreview } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { FilePicker } from '../../primitives/FilePicker';
import { listenForExtension } from '../../primitives/inbox';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './CrunchyrollScreen.styles';

type State =
  | { kind: 'waiting' }
  | { kind: 'matching' }
  | { kind: 'preview'; preview: CrunchyPreview }
  | { kind: 'saving'; preview: CrunchyPreview }
  | { kind: 'done'; saved: number; failed: number }
  | { kind: 'error'; message: string };

/** How many matches the preview shows before "Show more". */
const FIRST = 20;
const STEPS = [
  'Add the Peak Fiction extension to Chrome.',
  'Open crunchyroll.com and sign in there.',
  'Click the extension, then "Send my history to Peak Fiction". You land back here with a preview.',
];

function MatchRow({ match }: { match: CrunchyMatch }) {
  const s = useStyles(styles);
  const t = match.title;
  const where = match.status === 'completed' ? statusWord('completed', 'anime') : `${statusWord(match.status, 'anime')}, episode ${match.progress}${t.total ? ` of ${t.total}` : ''}`;
  return (
    <Box as="li" style={s.row} testID={`crunchy-match-${t.id}`}>
      <CoverArt title={t.title} src={t.cover} size="xs" />
      <Pressable style={s.rowBody} href={titleHref(t.id)}>
        <Text style={s.rowTitle} numberOfLines={1}>{t.title}</Text>
        <Text style={s.rowMeta} numberOfLines={1}>{`${where} · on Crunchyroll as ${match.from}`}</Text>
      </Pressable>
      {match.action === 'keep' ? <Text style={s.rowMark}>Already yours</Text> : null}
      {match.action === 'update' ? <Text style={s.rowMark}>{`Was at episode ${match.was ?? 0}`}</Text> : null}
    </Box>
  );
}

/** Brings a Crunchyroll watch history in: the browser extension hands it over, the reader sees what matched, then confirms. */
export function CrunchyrollScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { client, viewer, libraryChanged } = useAppData();
  const toast = useToast();
  const [state, setState] = useState<State>({ kind: 'waiting' });
  const [showing, setShowing] = useState(FIRST);
  const signedIn = Boolean(viewer);

  const match = (groups: unknown) => {
    setState({ kind: 'matching' });
    setShowing(FIRST);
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
    const items = preview.matches.filter((m) => m.action !== 'keep').map((m) => ({ titleId: m.title.id, status: m.status, progress: m.progress }));
    setState({ kind: 'saving', preview });
    client.saveCrunchyroll(items).then(
      (result) => {
        libraryChanged();
        toast(`Saved ${result.saved} anime from Crunchyroll`);
        setState({ kind: 'done', saved: result.saved, failed: result.failed });
      },
      (error: unknown) => setState({ kind: 'error', message: error instanceof ApiError ? error.message : 'The import did not finish. Try again: nothing is doubled.' }),
    );
  };

  const preview = state.kind === 'preview' || state.kind === 'saving' ? state.preview : null;
  const fresh = preview ? preview.matches.filter((m) => m.action === 'add') : [];
  const moved = preview ? preview.matches.filter((m) => m.action === 'update') : [];
  const kept = preview ? preview.matches.length - fresh.length - moved.length : 0;
  const changes = fresh.length + moved.length;
  return (
    <Page testID="screen-crunchyroll" topInset={topInset}>
      <Box style={s.back}><Button variant="ghost" size="sm" href="/more" testID="back-more">More</Button></Box>
      <Box style={s.main}>
        <Box style={s.head}>
          <Text as="h1" style={s.title}>Import from Crunchyroll</Text>
          <Text as="p" style={s.lead}>Bring over what you watched there: which shows, how far you got, and what you finished. Crunchyroll keeps no scores, so those stay empty for you to fill in.</Text>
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
              <Text style={s.strong} testID="crunchy-summary">{`${preview.matches.length} of ${preview.found} seasons matched`}</Text>
              <Text as="p" style={s.note}>
                {changes === 0
                  ? 'Everything that matched is already in your library and at least as far along, so there is nothing to change.'
                  : [
                    fresh.length > 0 ? `${fresh.length} will be added to My Fiction.` : '',
                    moved.length > 0 ? `${moved.length} you already have will move forward to where you are on Crunchyroll, keeping your score and review.` : '',
                    kept > 0 ? `${kept} are already yours and stay as they are.` : '',
                    'Nothing is added twice.',
                  ].filter(Boolean).join(' ')}
              </Text>
              <Box as="ul" style={s.list} testID="crunchy-matches">
                {preview.matches.slice(0, showing).map((m) => <MatchRow key={m.title.id} match={m} />)}
              </Box>
              {preview.matches.length > showing ? (
                <Box style={s.actions}><Button size="sm" variant="secondary" onPress={() => setShowing(showing + FIRST)} testID="crunchy-more">Show more</Button></Box>
              ) : null}
              <Box style={s.actions}>
                {changes > 0 ? <Button onPress={() => save(preview)} disabled={state.kind === 'saving'} testID="crunchy-save">{state.kind === 'saving' ? 'Saving' : fresh.length === 0 ? `Update ${moved.length} in My Fiction` : moved.length === 0 ? `Add ${fresh.length} to My Fiction` : `Add ${fresh.length} and update ${moved.length}`}</Button> : null}
                <Button variant="ghost" onPress={() => setState({ kind: 'waiting' })} disabled={state.kind === 'saving'} testID="crunchy-cancel">Cancel</Button>
              </Box>
            </Section>
            {preview.unmatched.length > 0 ? (
              <Section title="Not matched">
                <Text as="p" style={s.note} testID="crunchy-unmatched">{`We only add a show when its name matches exactly, so a wrong one never lands in your library. These ${preview.found - preview.matches.length} did not: ${preview.unmatched.slice(0, 40).join(', ')}${preview.unmatched.length > 40 ? ', and more' : ''}. You can add them from Search.`}</Text>
              </Section>
            ) : null}
          </>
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
