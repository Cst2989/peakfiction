'use client';
import { useState } from 'react';
import type { ComponentType } from 'react';
import { Button } from '../../components/Button/Button';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { expectSignIn, useAppData } from '../../data/AppData';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './WelcomeScreen.styles';

const REPO = 'https://github.com/Cst2989/peakfiction';

/** The way in: a handle, then the person approves access on their own server. */
function SignInForm({ error }: { error?: string }) {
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
      <Field kind="handle" value={handle} onChangeText={setHandle} onSubmit={go} label="Your handle" placeholder="name.bsky.social" testID="handle-input" />
      {problem ? <Text style={s.error} live="assertive" testID="sign-in-error">{problem}</Text> : null}
      <Box style={s.actions}>
        <Button onPress={go} disabled={busy} testID="sign-in">Sign in</Button>
      </Box>
    </Box>
  );
}

const REASONS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'A library that belongs to you', body: 'Every entry, score, review and list is saved as a record in your own Bluesky account. If you leave, or if we shut down, it all stays with you.' },
  { title: 'Recommendations from nine picks', body: 'Choose nine titles you love and get one to try next, with the reason it fits. Mark it seen, save it for later or ask for another.' },
  { title: 'Discover what to start', body: 'See what is airing this season, what people here add most and what they rate highest. Open any tag or creator to find more like it.' },
  { title: 'Your AI agent can read your list', body: 'Connect Claude or another agent with one copied prompt. It can search the catalog, look at your library and suggest what to watch next.' },
  { title: 'Bring the list you already have', body: 'Import from MyAnimeList, AniList, Kitsu, Crunchyroll or Netflix. Progress and scores come with it.' },
  { title: 'Progress in one tap', body: 'Count the next episode or chapter from the home page, and see when something you follow gets a new one.' },
  { title: 'People you already follow', body: 'The feed shows what the people you follow on Bluesky are watching and reading. There is no second list of follows to build.' },
  { title: 'Lists, reviews and a yearly goal', body: 'Group titles into lists, write reviews, post either to Bluesky, and set how much you want to finish this year.' },
];

/** What someone who is not signed in sees in place of the app: what it is, the way in, and what signing in gets them. */
export function WelcomeScreen({ topInset, error }: { topInset?: number; /** A problem from a sign-in that just failed. */ error?: string }) {
  const s = useStyles(styles);
  return (
    <Page testID="screen-welcome" topInset={topInset}>
      <Box style={s.brand}>
        <Text style={s.brandText}>Peak Fiction</Text>
      </Box>
      <Box as="section" style={s.hero}>
        <Box style={s.lead}>
          <Text as="h1" style={s.title}>Track your anime and manga. The list stays yours.</Text>
          <Text as="p" style={s.body}>Keep track of what you watch and read: where you are, what you scored, what you thought. Peak Fiction is built on AT Protocol, the network behind Bluesky, so your library is saved in your account, not in ours.</Text>
          <Text as="p" style={s.body}>It is free, with no ads and no tracking.</Text>
        </Box>
        <Box style={s.card} testID="welcome-sign-in">
          <Text as="h2" style={s.cardTitle}>Sign in with Bluesky</Text>
          <Text as="p" style={s.small}>Use your Bluesky handle, or any other AT Protocol account. You approve access on your own server, and we never see your password.</Text>
          <SignInForm error={error} />
          <Text as="p" style={s.small}>No account yet? Make one for free at bsky.app, then come back.</Text>
        </Box>
      </Box>
      <Box as="section" style={s.reasons} testID="welcome-reasons">
        <Text as="h2" style={s.reasonsTitle}>What you get when you sign in</Text>
        <Box as="ul" style={s.points}>
          {REASONS.map((r) => (
            <Box as="li" key={r.title} style={s.point}>
              <Text as="h3" style={s.pointTitle}>{r.title}</Text>
              <Text as="p" style={s.pointBody}>{r.body}</Text>
            </Box>
          ))}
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
    const { topInset, error } = props as { topInset?: number; error?: string };
    return <WelcomeScreen topInset={topInset} error={error} />;
  };
}
