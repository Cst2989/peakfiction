'use client';
import { useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Button } from '../../components/Button/Button';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { Tag, TagGroup } from '../../components/Tag/Tag';
import { expectSignIn, useAppData, useLoad } from '../../data/AppData';
import type { Showcase } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { AgentArt, CoverWall, FeedArt, GridArt, ProgressDemo, shownFrom } from './art';
import { styles } from './WelcomeScreen.styles';

const REPO = 'https://github.com/Cst2989/peakfiction';

/** The way in: a handle, then the person approves access on their own server. */
function SignInForm({ error, id = '' }: { error?: string; /** Added to the test handles when a page has a second form. */ id?: string }) {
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
    expectSignIn();
    Promise.resolve(signIn(clean)).catch((e: unknown) => setProblem(e instanceof Error ? e.message : 'Sign-in did not start. Try again.')).finally(() => setBusy(false));
  };
  return (
    <Box style={s.form}>
      <Field kind="handle" value={handle} onChangeText={setHandle} onSubmit={go} label="Your handle" placeholder="name.bsky.social" testID={`handle-input${id}`} />
      {problem ? <Text style={s.error} live="assertive" testID={`sign-in-error${id}`}>{problem}</Text> : null}
      <Box style={s.actions}>
        <Button onPress={go} disabled={busy} testID={`sign-in${id}`}>Sign in</Button>
      </Box>
    </Box>
  );
}

const SOURCES = ['MyAnimeList', 'AniList', 'Kitsu', 'Crunchyroll', 'Netflix'] as const;

/** One thing the app does: the words on one side, a working piece of the app on the other. */
function Part({ title, body, flip = false, children }: { title: string; body: string; /** The picture comes first on wide screens. */ flip?: boolean; children: ReactNode }) {
  const s = useStyles(styles, { flip });
  return (
    <Box as="section" style={s.part}>
      <Box style={s.partText}>
        <Text as="h2" style={s.partTitle}>{title}</Text>
        <Text as="p" style={s.partBody}>{body}</Text>
      </Box>
      <Box style={s.partArt}>{children}</Box>
    </Box>
  );
}

export type WelcomeProps = {
  topInset?: number;
  /** A problem from a sign-in that just failed. */
  error?: string;
  /** The titles for the pictures, when the server already has them. Otherwise they are fetched. */
  showcase?: Showcase | null;
};

/** What someone who is not signed in sees in place of the app: what it is, the way in, and what signing in gets them. */
export function WelcomeScreen({ topInset, error, showcase }: WelcomeProps) {
  const s = useStyles(styles);
  const { client } = useAppData();
  const loaded = useLoad(() => (showcase ? Promise.resolve(showcase) : client.showcase()), [], 'showcase');
  const shown = shownFrom(showcase ?? (loaded.state === 'done' ? loaded.data : null));
  // The wall mixes both kinds, so anime and manga sit side by side.
  const wall = shown.anime.slice(0, 8).flatMap((a, i) => { const m = shown.manga[i]; return m ? [a, m] : [a]; });
  return (
    <Page testID="screen-welcome" topInset={topInset}>
      <Box style={s.brand}>
        <Text style={s.brandText}>Peak Fiction</Text>
      </Box>
      <Box as="section" style={s.hero}>
        <Box style={s.lead}>
          <Text as="h1" style={s.title}>Track your anime and manga. The list stays yours.</Text>
          <Text as="p" style={s.body}>Keep your place in everything you watch and read, score it, review it, and find what to start next. Your library is saved in your own Bluesky account, not in ours. Free, with no ads and no tracking.</Text>
          <Box style={s.card} testID="welcome-sign-in">
            <Text as="h2" style={s.cardTitle}>Sign in with Bluesky</Text>
            <SignInForm error={error} />
            <Text as="p" style={s.small}>Any AT Protocol account works. You approve access on your own server, and we never see your password. No account yet? Make one for free at bsky.app.</Text>
          </Box>
        </Box>
        <Box style={s.heroArt}><CoverWall titles={wall} /></Box>
      </Box>

      <Box style={s.parts}>
        <Part title="One tap, saved where you can keep it" body="Count the next episode or chapter from your home page. Each tap writes a record to your own Bluesky account, not to our database. If you leave, or if we shut down, your library stays with you and any other app can read it.">
          <ProgressDemo shown={shown} />
        </Part>
        <Part flip title="Nine you love in, one to try next out" body="Build a 3x3 of your favourites and get a single recommendation, with the reason it fits. Mark it seen, save it for later, or ask for another.">
          <GridArt shown={shown} />
        </Part>
        <Part title="See what the people you follow are into" body="The feed shows what people you already follow on Bluesky are watching and reading, with their scores and reviews. There is no second list of follows to build.">
          <FeedArt shown={shown} />
        </Part>
        <Part flip title="Your AI agent can read your list" body="Connect Claude or another agent with one copied prompt. It can search the catalog, look at your library and suggest what to watch or read next.">
          <AgentArt shown={shown} />
        </Part>

        <Box as="section" style={s.more} testID="welcome-reasons">
          <Text as="h2" style={s.partTitle}>And the rest of a good tracker</Text>
          <Box as="ul" style={s.points}>
            <Box as="li" style={s.point}>
              <Text as="h3" style={s.pointTitle}>Bring the list you already have</Text>
              <Text as="p" style={s.pointBody}>Import your progress and scores, so you do not start from nothing.</Text>
              <TagGroup label="Where you can import from">
                {SOURCES.map((name) => <Tag key={name}>{name}</Tag>)}
              </TagGroup>
            </Box>
            <Box as="li" style={s.point}>
              <Text as="h3" style={s.pointTitle}>Discover what to start</Text>
              <Text as="p" style={s.pointBody}>See what is airing this season, what people here add most and what they rate highest. Open any tag or creator to find more like it.</Text>
            </Box>
            <Box as="li" style={s.point}>
              <Text as="h3" style={s.pointTitle}>Lists, reviews and a yearly goal</Text>
              <Text as="p" style={s.pointBody}>Group titles into lists, write reviews, post either to Bluesky, and set how much you want to finish this year.</Text>
            </Box>
          </Box>
        </Box>

        <Box as="section" style={s.close} testID="welcome-close">
          <Box style={s.closeText}>
            <Text as="h2" style={s.partTitle}>Start your list</Text>
            <Text as="p" style={s.partBody}>Sign in with the Bluesky account you already have. It takes one step, and everything you add is yours to keep.</Text>
          </Box>
          <Box style={s.closeForm}><SignInForm id="-end" /></Box>
        </Box>
      </Box>

      <Box style={s.foot}>
        <Text as="p" style={s.small}>Peak Fiction is open source. Read how it works and what happens to your data before you sign in.</Text>
        <Box style={s.actions}>
          <Button size="sm" variant="secondary" href="/about" testID="welcome-about">About and privacy</Button>
          <Button size="sm" variant="secondary" icon="link" href={REPO} testID="welcome-source">Source code</Button>
        </Box>
      </Box>
    </Page>
  );
}

/** Wraps a screen so that only someone signed in sees it. Everyone else gets the welcome page. */
export function signedInOnly<P extends object>(Screen: ComponentType<P>): ComponentType<P> {
  return function SignedInOnly(props: P) {
    const { signedOut } = useAppData();
    if (!signedOut) return <Screen {...props} />;
    const { topInset, error, showcase } = props as WelcomeProps;
    return <WelcomeScreen topInset={topInset} error={error} showcase={showcase} />;
  };
}
