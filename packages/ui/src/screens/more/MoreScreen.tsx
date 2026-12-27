'use client';
import { PastChallenges } from '../../components/Challenge/Challenge';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { Section } from '../../components/Section/Section';
import { useAppData, useLoad } from '../../data/AppData';
import { ApiError } from '../../data/client';
import type { ImportResult } from '../../data/types';
import { useToast } from '../../components/Toast/Toast';
import { copyLink } from '../../primitives/share';
import { useThemeChoice } from '../../engine/theme';
import type { ThemeChoice } from '../../engine/theme';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { FilePicker } from '../../primitives/FilePicker';
import { Text } from '../../primitives/Text';
import { styles } from './MoreScreen.styles';

function SignIn({ error }: { error?: string }) {
  const s = useStyles(styles);
  const { signIn } = useAppData();
  const [handle, setHandle] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(error ?? null);
  const clean = handle.trim().replace(/^@/, '');
  const go = () => {
    if (!/^[a-zA-Z0-9.-]{3,253}$/.test(clean) || !clean.includes('.')) {
      setProblem('Enter your full handle, such as name.bsky.social.');
      return;
    }
    setProblem(null);
    setBusy(true);
    Promise.resolve(signIn(clean)).catch((e: unknown) => setProblem(e instanceof Error ? e.message : 'Sign-in did not start. Try again.')).finally(() => setBusy(false));
  };
  return (
    <Box style={s.group}>
      <Text as="p" style={s.text}>Sign in with your Bluesky or other atproto account. Your library is saved to that account, not to us, and you approve access on your own server.</Text>
      <Field kind="handle" value={handle} onChangeText={setHandle} onSubmit={go} label="Your handle" placeholder="name.bsky.social" testID="handle-input" />
      {problem ? <Text style={s.error} live="assertive" testID="sign-in-error">{problem}</Text> : null}
      <Box style={s.actions}>
        <Button onPress={go} disabled={busy} testID="sign-in">Sign in</Button>
      </Box>
    </Box>
  );
}

type ImportState = { kind: 'idle' } | { kind: 'busy' } | { kind: 'done'; result: ImportResult } | { kind: 'error'; message: string };

function Import() {
  const s = useStyles(styles);
  const { client, libraryChanged } = useAppData();
  const [state, setState] = useState<ImportState>({ kind: 'idle' });
  const [aniList, setAniList] = useState('');
  const [kitsu, setKitsu] = useState('');
  const run = (work: Promise<ImportResult>) => {
    setState({ kind: 'busy' });
    work.then(
      (result) => {
        libraryChanged();
        setState({ kind: 'done', result });
      },
      (error: unknown) => setState({ kind: 'error', message: error instanceof ApiError ? error.message : 'The import did not finish. Try again.' }),
    );
  };
  const fromAniList = () => {
    const name = aniList.trim().replace(/^@/, '');
    if (name === '') setState({ kind: 'error', message: 'Enter your AniList username first.' });
    else run(client.importAniList(name));
  };
  const fromKitsu = () => {
    const name = kitsu.trim();
    if (name === '') setState({ kind: 'error', message: 'Enter your Kitsu username first.' });
    else run(client.importKitsu(name));
  };
  const busy = state.kind === 'busy';
  return (
    <Box style={s.group}>
      <Text as="p" style={s.text}>Bring your list from another site. Titles you already have are updated, not doubled, so it is safe to import again.</Text>

      <Box style={s.group}>
        <Text as="h3" style={s.strong}>AniList</Text>
        <Text as="p" style={s.small}>Enter your AniList username. Your list has to be public there. Scores, progress and dates come over; private notes do not.</Text>
        <Field kind="handle" value={aniList} onChangeText={setAniList} onSubmit={fromAniList} label="AniList username" placeholder="AniList username" testID="anilist-name" />
        <Box style={s.actions}>
          <Button variant="secondary" icon="import" onPress={fromAniList} disabled={busy} testID="import-anilist">Import from AniList</Button>
        </Box>
      </Box>

      <Box style={s.group}>
        <Text as="h3" style={s.strong}>Kitsu</Text>
        <Text as="p" style={s.small}>Enter your Kitsu username, or paste the link to your profile. Entries you marked private on Kitsu are left out.</Text>
        <Field kind="handle" value={kitsu} onChangeText={setKitsu} onSubmit={fromKitsu} label="Kitsu username" placeholder="Kitsu username or profile link" testID="kitsu-name" />
        <Box style={s.actions}>
          <Button variant="secondary" icon="import" onPress={fromKitsu} disabled={busy} testID="import-kitsu">Import from Kitsu</Button>
        </Box>
      </Box>

      <Box style={s.group}>
        <Text as="h3" style={s.strong}>Crunchyroll and Netflix</Text>
        <Text as="p" style={s.small}>Bring over the anime you watched: which shows, how far you got, what you finished. Crunchyroll uses a small Chrome extension; Netflix uses the file it lets you download.</Text>
        <Box style={s.actions}>
          <Button variant="secondary" icon="import" href="/import/crunchyroll" testID="import-crunchyroll">Import what you watched</Button>
        </Box>
      </Box>

      <Box style={s.group}>
        <Text as="h3" style={s.strong}>MyAnimeList</Text>
        <Text as="p" style={s.small}>Sign in on MyAnimeList, then open myanimelist.net/panel.php?go=export in your browser. Export your anime list, then your manga list, and choose each file here. The page is easy to miss in MyAnimeList's menus, so the address is the quickest way.</Text>
        <FilePicker
          accept=".xml,.gz,application/xml,text/xml,application/gzip"
          onText={(xml) => run(client.importMal(xml))}
          onError={(message) => setState({ kind: 'error', message })}
          fallback={<Text style={s.small} testID="import-web-only">Importing a file works in the web version for now. Sign in there with the same handle and your list shows up here too.</Text>}
        >
          {(open) => (
            <Box style={s.actions}>
              <Button variant="secondary" icon="import" onPress={open} disabled={busy} testID="import-choose">Choose export file</Button>
            </Box>
          )}
        </FilePicker>
      </Box>

      {state.kind === 'busy' ? <Text style={s.small} live="polite">Importing. Large lists take a minute.</Text> : null}
      {state.kind === 'error' ? <Text style={s.error} live="assertive" testID="import-error">{state.message}</Text> : null}
      {state.kind === 'done' ? (
        <Box style={s.group} testID="import-result">
          <Text style={s.strong} live="polite">{`Saved ${state.result.saved} of ${state.result.found} titles`}</Text>
          {state.result.failed > 0 ? <Text style={s.error}>{`${state.result.failed} could not be saved. Import again to retry them.`}</Text> : null}
          {state.result.unmatched.length > 0 ? (
            <Text style={s.small}>{`Not in our catalog yet (${state.result.found - state.result.matched}): ${state.result.unmatched.slice(0, 12).join(', ')}${state.result.unmatched.length > 12 ? ', and more' : ''}`}</Text>
          ) : null}
          <Box style={s.actions}><Button size="sm" href="/my-fiction">Open My Fiction</Button></Box>
        </Box>
      ) : null}
    </Box>
  );
}

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** How to let an AI assistant read the catalog, your library and your picks. */
function Assistant() {
  const s = useStyles(styles);
  const { shareUrl, viewer } = useAppData();
  const toast = useToast();
  // The site's own address is only known in the browser, so the full link is filled in once the page is there.
  const [address, setAddress] = useState('/api/mcp');
  useEffect(() => setAddress(shareUrl('/api/mcp')), [shareUrl]);
  return (
    <Section title="Use with Claude">
      <Box style={s.group}>
        <Text as="p" style={s.small}>Connect Peak Fiction to Claude and ask it things like "what should I watch next?" or "what did I score highest this year?". It can search the catalog, read a library and get recommendations. It cannot change anything.</Text>
        <Text as="p" style={s.small}>In Claude, open Settings, then Connectors, choose "Add custom connector" and paste this address{viewer?.handle ? `. Then tell it your handle, ${viewer.handle}` : ''}.</Text>
        <Text style={s.strong} testID="mcp-address">{address}</Text>
        <Box style={s.actions}>
          <Button size="sm" variant="secondary" icon="link" onPress={() => void copyLink(address).then((done) => toast(done === 'copied' ? 'Address copied' : 'Could not copy. Select the address and copy it by hand.'))} testID="mcp-copy">Copy address</Button>
        </Box>
        <Text as="p" style={s.small}>Libraries on Peak Fiction are public, as everything on AT Protocol is, so this needs no password and anyone can read a library by its handle. Hidden lists are not included.</Text>
      </Box>
    </Section>
  );
}

function Appearance() {
  const { choice, setChoice } = useThemeChoice();
  return (
    <Section title="Appearance">
      <ChoiceGroup testID="theme-choice">
        {THEMES.map((theme) => (
          <Choice key={theme.value} selected={choice === theme.value} onPress={() => setChoice(theme.value)} testID={`theme-${theme.value}`}>{theme.label}</Choice>
        ))}
      </ChoiceGroup>
    </Section>
  );
}

function Sources() {
  const s = useStyles(styles);
  const { client } = useAppData();
  const loaded = useLoad(() => client.sources(), []);
  if (loaded.state !== 'done') return null;
  return (
    <Section title="Where the catalog comes from">
      <Box style={s.sources}>
        {loaded.data.map((source) => (
          <Box key={source.name} style={s.source}>
            <Text style={s.strong}>{source.name}</Text>
            <Text style={s.small}>{`${source.attribution} Licence: ${source.licence}.`}</Text>
          </Box>
        ))}
      </Box>
      <Text style={s.small}>Cover images are loaded straight from these sources and the sites they name. We keep no copies. A title without a cover gets one drawn by the app.</Text>
    </Section>
  );
}

export function MoreScreen({ topInset, error }: { topInset?: number; /** A problem from a sign-in that just failed. */ error?: string }) {
  const s = useStyles(styles);
  const { viewer, signOut } = useAppData();
  const [busy, setBusy] = useState(false);
  return (
    <Page testID="screen-more" topInset={topInset}>
      <Box style={s.column}>
        <Text as="h1" style={s.title}>Account</Text>
        <Section title="Account">
          {viewer === undefined ? <Text style={s.text}>Loading…</Text> : null}
          {viewer === null ? <SignIn error={error} /> : null}
          {viewer ? (
            <Box style={s.group}>
              <Text style={s.strong} testID="signed-in-as">{viewer.handle ? `@${viewer.handle}` : viewer.did}</Text>
              <Text style={s.small}>Your entries are records in this account. Signing out here does not delete them.</Text>
              <Box style={s.actions}>
                <Button variant="secondary" disabled={busy} testID="sign-out" onPress={() => { setBusy(true); void signOut().finally(() => setBusy(false)); }}>Sign out</Button>
              </Box>
            </Box>
          ) : null}
        </Section>
        <PastChallenges />
        {viewer ? <Section title="Import your list"><Import /></Section> : null}
        <Assistant />
        <Appearance />
        <Sources />
      </Box>
    </Page>
  );
}
