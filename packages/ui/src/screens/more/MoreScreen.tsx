'use client';
import { PastChallenges } from '../../components/Challenge/Challenge';
import { useEffect, useState } from 'react';
import { Avatar } from '../../components/Avatar/Avatar';
import { Button } from '../../components/Button/Button';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { SiteFooter } from '../../components/SiteFooter/SiteFooter';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useAppData, useLoad } from '../../data/AppData';
import { ApiError } from '../../data/client';
import type { ImportResult, Viewer } from '../../data/types';
import { useToast } from '../../components/Toast/Toast';
import { copyLink } from '../../primitives/share';
import { useThemeChoice } from '../../engine/theme';
import type { ThemeChoice } from '../../engine/theme';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { FilePicker } from '../../primitives/FilePicker';
import { Text } from '../../primitives/Text';
import { REPO_URL } from '../about/AboutScreen';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './MoreScreen.styles';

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
      <Box style={s.grid}>
        <Box style={s.tile}>
          <Text as="h3" style={s.strong}>AniList</Text>
          <Text as="p" style={s.tileNote}>Enter your AniList username. Your list has to be public there. Scores, progress and dates come over; private notes do not.</Text>
          <Field kind="handle" value={aniList} onChangeText={setAniList} onSubmit={fromAniList} label="AniList username" placeholder="AniList username" testID="anilist-name" />
          <Box style={s.actions}>
            <Button size="sm" variant="secondary" icon="import" onPress={fromAniList} disabled={busy} testID="import-anilist">Import from AniList</Button>
          </Box>
        </Box>

        <Box style={s.tile}>
          <Text as="h3" style={s.strong}>Kitsu</Text>
          <Text as="p" style={s.tileNote}>Enter your Kitsu username, or paste the link to your profile. Entries you marked private on Kitsu are left out.</Text>
          <Field kind="handle" value={kitsu} onChangeText={setKitsu} onSubmit={fromKitsu} label="Kitsu username" placeholder="Kitsu username or profile link" testID="kitsu-name" />
          <Box style={s.actions}>
            <Button size="sm" variant="secondary" icon="import" onPress={fromKitsu} disabled={busy} testID="import-kitsu">Import from Kitsu</Button>
          </Box>
        </Box>

        <Box style={s.tile}>
          <Text as="h3" style={s.strong}>Crunchyroll and Netflix</Text>
          <Text as="p" style={s.tileNote}>Bring over the anime you watched: which shows, how far you got, what you finished. Crunchyroll uses a small Chrome extension; Netflix uses the file it lets you download.</Text>
          <Box style={s.actions}>
            <Button size="sm" variant="secondary" icon="import" href="/import/crunchyroll" testID="import-crunchyroll">Import what you watched</Button>
          </Box>
        </Box>

        <Box style={s.tile}>
          <Text as="h3" style={s.strong}>MyAnimeList</Text>
          <Text as="p" style={s.tileNote}>Sign in on MyAnimeList, then open myanimelist.net/panel.php?go=export in your browser. Export your anime list, then your manga list, and choose each file here. The page is easy to miss in MyAnimeList's menus, so the address is the quickest way.</Text>
          <FilePicker
            accept=".xml,.gz,application/xml,text/xml,application/gzip"
            onText={(xml) => run(client.importMal(xml))}
            onError={(message) => setState({ kind: 'error', message })}
            fallback={<Text style={s.small} testID="import-web-only">Importing a file works in the web version for now. Sign in there with the same handle and your list shows up here too.</Text>}
          >
            {(open) => (
              <Box style={s.actions}>
                <Button size="sm" variant="secondary" icon="import" onPress={open} disabled={busy} testID="import-choose">Choose export file</Button>
              </Box>
            )}
          </FilePicker>
        </Box>
      </Box>
    </Box>
  );
}

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Gets an AI agent set up with Peak Fiction: one prompt to paste that connects it and explains what it can do, and a skill to keep. */
/** The assistants this person has approved, each with a way to end it. */
function Connections() {
  const s = useStyles(styles);
  const { client } = useAppData();
  const toast = useToast();
  const found = useLoad(() => client.agentConnections(), [], 'agent-connections');
  const [ending, setEnding] = useState<string | null>(null);
  const end = (id: string, name: string) => {
    setEnding(id);
    client.endAgentConnection(id).then(() => { toast(`${name} removed`); found.reload(); }).catch(() => toast('Could not remove it. Try again.')).finally(() => setEnding(null));
  };
  if (found.state !== 'done') return found.state === 'error' ? <Text as="p" style={s.error} testID="connections-error">Your connected agents did not load.</Text> : null;
  return (
    <Box style={s.manual} testID="connections">
      <Text as="h3" style={s.strong}>Connected agents</Text>
      {found.data.length === 0 ? <Text as="p" style={s.small} testID="connections-none">None yet. An agent shows here once you approve it.</Text> : (
        <Box style={s.records}>
          {found.data.map((c) => (
            <Box key={c.id} style={s.record} testID="connection">
              <Box style={s.addressRow}>
                <Box style={s.who}>
                  <Text style={s.address}>{c.name}</Text>
                  <Text style={s.small}>{`${c.scope.includes('write') ? 'Reads, and edits your lists' : 'Reads only'}. Since ${c.since.slice(0, 10)}.`}</Text>
                </Box>
                <Button size="sm" variant="secondary" disabled={ending === c.id} onPress={() => end(c.id, c.name)} testID="connection-remove">Remove</Button>
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

function Assistant() {
  const s = useStyles(styles);
  const { client, shareUrl, viewer } = useAppData();
  const toast = useToast();
  const handle = viewer?.handle ?? null;
  // Loaded ahead of the press: a browser only lets a page copy while it is answering the press itself.
  const guide = useLoad(() => client.agentGuide(handle), [handle], `agent-guide:${handle ?? ''}`);
  // The site's own address is only known in the browser, so the full link is filled in once the page is there.
  const [address, setAddress] = useState('/api/mcp');
  useEffect(() => setAddress(shareUrl('/api/mcp')), [shareUrl]);
  const ready = guide.state === 'done';
  const copy = (what: string, done: string) => void copyLink(what).then((r) => {
    // On a phone this opens the share sheet, which says for itself what happened.
    if (r !== 'shared') toast(r === 'copied' ? done : 'Could not copy. Try again.');
  });
  return (
    <Section title="Onboard your agent">
      <Box style={s.card} testID="agent-card">
        <Box style={s.cardText}>
          <Text as="p" style={s.text}>Get Claude or another AI agent set up with Peak Fiction. Then ask it "what should I watch next?" or "what did I score highest this year?".</Text>
          <Text as="p" style={s.small}>The prompt connects the agent, tells it everything it can do and points it to the skill. It can search and browse the catalog with cover images, read libraries and lists, get recommendations and a 3x3 pick, see what is popular here, and create, change and delete your lists. It cannot touch your library, scores or reviews.</Text>
        </Box>
        {guide.state === 'error' ? (
          <Box style={s.actions}>
            <Text as="p" style={s.error}>The prompt did not load.</Text>
            <Button size="sm" variant="secondary" onPress={guide.reload} testID="agent-retry">Try again</Button>
          </Box>
        ) : (
          <Box style={s.actions}>
            <Button size="sm" icon="copy" disabled={!ready} onPress={() => { if (ready) copy(guide.data.prompt, 'Prompt copied. Paste it into your agent.'); }} testID="agent-copy">Copy a prompt for your agent</Button>
            <Button size="sm" variant="secondary" icon="download" href={ready ? guide.data.skillUrl : '/agent/SKILL.md'} testID="agent-skill">Get the skill</Button>
          </Box>
        )}
        <Box style={s.manual}>
          <Text as="p" style={s.small}>Or connect by hand: in the Claude app open Settings, then Connectors, choose "Add custom connector", paste this address and press Connect.</Text>
          <Box style={s.addressRow}>
            <Text style={s.address} testID="mcp-address">{address}</Text>
            <Button size="sm" variant="secondary" icon="link" onPress={() => copy(address, 'Address copied')} testID="mcp-copy">Copy address</Button>
          </Box>
          <Text as="p" style={s.small}>The agent asks you to sign in here and approve it. It then acts as you and only as you, it never sees your password, and you can remove it below at any time. It stays connected when you sign out of this site, until you remove it or a year passes without it being used.</Text>
        </Box>
        {viewer ? <Connections /> : null}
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

/** Who is signed in, with the way to their public page and the way out. */
function Profile({ viewer }: { viewer: Viewer }) {
  const s = useStyles(styles);
  const { signOut } = useAppData();
  const [busy, setBusy] = useState(false);
  const name = viewer.displayName ?? viewer.handle ?? 'You';
  return (
    <Box style={s.card}>
      <Box style={s.profile}>
        <Avatar name={name} src={viewer.avatarUrl} />
        <Box style={s.who}>
          <Text style={s.strong} numberOfLines={1}>{name}</Text>
          <Text style={s.small} numberOfLines={1} testID="signed-in-as">{viewer.handle ? `@${viewer.handle}` : viewer.did}</Text>
        </Box>
      </Box>
      <Text as="p" style={s.small}>Your entries are records in this account, not with us. Signing out here does not delete them.</Text>
      <Box style={s.actions}>
        {viewer.handle ? <Button size="sm" variant="secondary" href={`/profile/${viewer.handle}`} testID="open-profile">Open your profile</Button> : null}
        <Button size="sm" variant="secondary" disabled={busy} testID="sign-out" onPress={() => { setBusy(true); void signOut().finally(() => setBusy(false)); }}>Sign out</Button>
      </Box>
    </Box>
  );
}

/** The kinds of record Peak Fiction writes to an account, by the name they have there. */
const RECORDS: ReadonlyArray<{ type: string; holds: string }> = [
  { type: 'app.peakfiction.entry', holds: 'One per title: status, progress, score, review and dates.' },
  { type: 'app.peakfiction.list', holds: 'One per list: its name, description and the titles in it.' },
  { type: 'app.peakfiction.goal', holds: 'One per year: how many anime and manga you aim to finish.' },
];
/** A public viewer for AT Protocol records. Not ours: any such viewer shows the same thing. */
const RECORD_VIEWER = 'https://pdsls.dev/at://';

/** What AT Protocol is, where a library is kept, and where its owner can look at the records themselves. */
function YourData() {
  const s = useStyles(styles);
  const { viewer } = useAppData();
  return (
    <Section title="Where your data lives">
      <Box style={s.card} testID="data-card">
        <Box style={s.cardText}>
          <Text as="p" style={s.text}>Peak Fiction runs on AT Protocol, the open network behind Bluesky. Your account there lives on a server you chose, and apps like this one read and write records in it with your permission.</Text>
          <Text as="p" style={s.small}>When you add a title, score it or make a list, the record is written to your account first. We keep a copy so pages load fast. Delete an entry here and it is deleted from your account too. If Peak Fiction went away, your library would still be there for any other app to read.</Text>
          <Text as="p" style={s.small}>Who can see it: everything you add, score or review is public, like a Bluesky post. It is not a post, though, so it never shows in your Bluesky feed or on your Bluesky profile unless you share it yourself.</Text>
          <Text as="p" style={s.small}>How much fits: an entry is a few lines of text, so a library of thousands of titles is tiny. There is no limit you would reach by tracking what you watch and read.</Text>
        </Box>
        <Box as="ul" style={s.records}>
          {RECORDS.map((r) => (
            <Box as="li" key={r.type} style={s.record}>
              <Text style={s.address}>{r.type}</Text>
              <Text style={s.small}>{r.holds}</Text>
              {viewer ? <Box style={s.actions}><Button size="sm" variant="secondary" icon="link" href={`${RECORD_VIEWER}${viewer.did}/${r.type}`} testID={`data-${r.type.split('.').pop() ?? ''}`}>See these records</Button></Box> : null}
            </Box>
          ))}
        </Box>
        <Text as="p" style={s.small}>{viewer ? 'The links open pdsls.dev, an independent viewer for AT Protocol accounts. It shows the records as they are stored, and it is public: anyone can look up any account the same way.' : 'Sign in and this shows links to your own records, as they are stored in your account.'}</Text>
      </Box>
    </Section>
  );
}

function About() {
  const s = useStyles(styles);
  return (
    <Section title="About">
      <Text as="p" style={s.small}>Peak Fiction is free and open source, under the AGPL 3.0 licence.</Text>
      <Box style={s.actions}>
        <Button size="sm" variant="secondary" href="/about" testID="more-about">About and privacy</Button>
        <Button size="sm" variant="secondary" icon="link" href={REPO_URL} testID="more-repo">Source code</Button>
      </Box>
    </Section>
  );
}

/** Only drawn for the accounts that run the site. */
function Admin() {
  const s = useStyles(styles);
  return (
    <Section title="Admin">
      <Text as="p" style={s.small}>How many people use Peak Fiction and which features they use. Only you can see this.</Text>
      <Box style={s.actions}>
        <Button size="sm" variant="secondary" href="/admin" testID="more-admin">Open admin</Button>
      </Box>
    </Section>
  );
}

function MorePage({ topInset }: { topInset?: number; /** A problem from a sign-in that just failed: shown by the welcome page. */ error?: string }) {
  const s = useStyles(styles);
  const { viewer, admin } = useAppData();
  return (
    <Page testID="screen-more" topInset={topInset}>
      <Text as="h1" style={s.title}>Account</Text>
      {/* What you do here on the left; what you set once and leave on the right. On a phone the right follows the left. */}
      <Box style={s.columns}>
        <Box style={s.main}>
          {viewer === undefined ? <Skeleton kind="rows" count={2} label="Loading your account" /> : null}
          {viewer ? <Profile viewer={viewer} /> : null}
          <YourData />
          <Assistant />
          {viewer ? <Section title="Import your list"><Import /></Section> : null}
        </Box>
        <Box style={s.aside}>
          {admin ? <Admin /> : null}
          <Appearance />
          <PastChallenges />
          <Sources />
          <About />
        </Box>
      </Box>
      <SiteFooter />
    </Page>
  );
}

/** Only for someone signed in: everyone else gets the welcome page. */
export const MoreScreen = signedInOnly(MorePage);
