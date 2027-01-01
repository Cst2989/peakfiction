'use client';
import { useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Button } from '../../components/Button/Button';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { SiteFooter } from '../../components/SiteFooter/SiteFooter';
import { expectSignIn, useAppData, useLoad } from '../../data/AppData';
import type { Showcase } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Mark } from '../../primitives/Mark';
import { Text } from '../../primitives/Text';
import { Icon } from '../../primitives/Icon';
import { AgentArt, CoverWall, FeedArt, GridArt, ImportArt, ProgressDemo, shownFrom } from './art';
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
  // Peak Fiction has no accounts of its own: a new person makes a Bluesky one, and comes straight back signed in.
  const create = () => {
    setProblem(null);
    setBusy(true);
    expectSignIn();
    Promise.resolve(signIn(null)).catch((e: unknown) => setProblem(e instanceof Error ? e.message : 'Sign-up did not start. Try again.')).finally(() => setBusy(false));
  };
  return (
    <Box style={s.form}>
      <Field kind="handle" value={handle} onChangeText={setHandle} onSubmit={go} label="Your handle" placeholder="name.bsky.social" testID={`handle-input${id}`} />
      {problem ? <Text style={s.error} live="assertive" testID={`sign-in-error${id}`}>{problem}</Text> : null}
      <Box style={s.actions}>
        <Button onPress={go} disabled={busy} testID={`sign-in${id}`}>Sign in</Button>
        <Button variant="secondary" onPress={create} disabled={busy} testID={`create-account${id}`}>Create an account</Button>
      </Box>
    </Box>
  );
}

/** One thing the app does: what it is, why it matters, a way in, and a working piece of the app beside it. */
function Part({ title, body, points, cta, onStart, flip = false, testID, children }: { title: string; body: string; /** Short facts, each true of the app. */ points: readonly string[]; /** What the button says. It leads to the sign-in form. */ cta: string; onStart: () => void; /** The picture comes first on wide screens. */ flip?: boolean; testID: string; children: ReactNode }) {
  const s = useStyles(styles, { flip });
  return (
    <Box as="section" style={s.part} testID={testID}>
      <Box style={s.partText}>
        <Text as="h2" style={s.partTitle}>{title}</Text>
        <Text as="p" style={s.partBody}>{body}</Text>
        <Box as="ul" style={s.checks}>
          {points.map((point) => (
            <Box as="li" key={point} style={s.check}>
              <Icon name="check" style={s.checkMark} />
              <Text style={s.checkText}>{point}</Text>
            </Box>
          ))}
        </Box>
        <Box style={s.cta}><Button onPress={onStart} testID={`${testID}-start`}>{cta}</Button></Box>
      </Box>
      <Box style={s.partArt}>{children}</Box>
    </Box>
  );
}

const page = globalThis as { document?: { querySelector: (q: string) => { scrollIntoView?: (o: { behavior: 'smooth'; block: 'center' }) => void; focus?: (o: { preventScroll: boolean }) => void } | null } };
/** Every button on the page leads to the one sign-in form: bring it into view and put the cursor in it. */
function toSignIn(): void {
  const field = page.document?.querySelector('[data-testid="handle-input"]');
  field?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  field?.focus?.({ preventScroll: true });
}

/** A whole number as people write it: 309,722. */
const written = (n: number): string => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** People and entries are shown once there are enough for the number to mean something. */
const WORTH_SHOWING = { members: 100, entries: 1000 } as const;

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
  const data = showcase ?? (loaded.state === 'done' ? loaded.data : null);
  const stats = data?.stats ?? null;
  const shown = shownFrom(showcase ?? (loaded.state === 'done' ? loaded.data : null));
  // The wall mixes both kinds, so anime and manga sit side by side.
  const wall = shown.anime.slice(0, 8).flatMap((a, i) => { const m = shown.manga[i]; return m ? [a, m] : [a]; });
  return (
    <Page testID="screen-welcome" topInset={topInset}>
      <Box style={s.brand}>
        <Mark style={s.mark} />
        <Text style={s.brandText}>Peak Fiction</Text>
      </Box>
      <Box as="section" style={s.hero}>
        <Box style={s.lead}>
          <Text as="h1" style={s.title}>Track your anime and manga. You own the data.</Text>
          <Text as="p" style={s.body}>Keep in one place everything you watch and read, score it, review it, and find what to start next. Your library is saved in your own Bluesky account, not in ours. Free, with no ads, and nothing about you sold or shared.</Text>
          <Box style={s.card} testID="welcome-sign-in">
            <Text as="h2" style={s.cardTitle}>Sign in with Bluesky</Text>
            <SignInForm error={error} />
            <Text as="p" style={s.small}>Any AT Protocol account works. You approve access on your own server, and we never see your password. No account yet? Create an account makes you a free Bluesky one and brings you straight back here, signed in. By signing in you agree to the terms and the privacy policy, linked at the foot of this page.</Text>
          </Box>
        </Box>
        <Box style={s.heroArt}><CoverWall titles={wall} /></Box>
      </Box>

      <Box as="ul" style={s.stats} testID="welcome-stats">
        {stats ? <Box as="li" style={s.stat}><Text style={s.statNumber}>{written(stats.anime)}</Text><Text style={s.statLabel}>anime in the catalog</Text></Box> : null}
        {stats ? <Box as="li" style={s.stat}><Text style={s.statNumber}>{written(stats.manga)}</Text><Text style={s.statLabel}>manga, manhwa and light novels</Text></Box> : null}
        {stats && stats.members >= WORTH_SHOWING.members ? <Box as="li" style={s.stat}><Text style={s.statNumber}>{written(stats.members)}</Text><Text style={s.statLabel}>people keeping a list here</Text></Box> : null}
        {stats && stats.entries >= WORTH_SHOWING.entries ? <Box as="li" style={s.stat}><Text style={s.statNumber}>{written(stats.entries)}</Text><Text style={s.statLabel}>titles tracked so far</Text></Box> : null}
        <Box as="li" style={s.stat}><Text style={s.statNumber}>5</Text><Text style={s.statLabel}>places to import your list from</Text></Box>
        <Box as="li" style={s.stat}><Text style={s.statNumber}>0</Text><Text style={s.statLabel}>ads, trackers or paid tiers</Text></Box>
      </Box>

      <Box style={s.parts}>
        <Part
          testID="part-track"
          title="Keep track of your progress with one tap"
          body="Your home page lists everything you are in the middle of. Finish an episode or a chapter, tap once, and you are done. Try the buttons here: they work."
          points={['Every tap is saved to your own Bluesky account, not to our database.', 'Scores out of 10 and reviews are saved the same way.', 'If you leave, or if we shut down, your library stays with you and other apps can read it.']}
          cta="Start tracking free"
          onStart={toSignIn}
        >
          <ProgressDemo shown={shown} />
        </Part>
        <Part
          flip
          testID="part-grid"
          title="Nine favourites in, one recommendation out"
          body="Not sure what to start? Build a 3x3 of titles you love and get a single recommendation back, with the reason it fits you."
          points={['Mark the pick as seen, save it for later, or ask for another.', 'It never suggests something that is already in your library.', 'Works for anime and for manga.']}
          cta="Build your 3x3"
          onStart={toSignIn}
        >
          <GridArt shown={shown} />
        </Part>
        <Part
          testID="part-feed"
          title="See what your people are watching"
          body="Your feed shows what the people you follow from Bluesky are watching and reading right now, with their scores and their reviews."
          points={['It uses the follows you already have on Bluesky. There is no second list to build.', 'Add anything you see to your own list in one tap.', 'Share your own reviews and lists back to Bluesky when you want to.']}
          cta="See your feed"
          onStart={toSignIn}
        >
          <FeedArt shown={shown} />
        </Part>
        <Part
          flip
          testID="part-agent"
          title="Let your AI agent read your list"
          body="Ask Claude, or any other agent, what to watch next and get an answer based on what you have actually seen and how you scored it."
          points={['One copied prompt from your Account page sets it up.', 'It can search the catalog, read your library and fetch your recommendations.', 'It is read-only: an agent can look, but it can never change your list.']}
          cta="Connect your agent"
          onStart={toSignIn}
        >
          <AgentArt shown={shown} />
        </Part>
        <Part
          testID="part-import"
          title="Bring the list you already have"
          body="Years of watching should not have to be typed in again. Import your list and pick up where you left off."
          points={['Progress and scores come with it.', 'MyAnimeList by export file, AniList and Kitsu by username.', 'Crunchyroll and Netflix history through the browser extension.']}
          cta="Import my list"
          onStart={toSignIn}
        >
          <ImportArt />
        </Part>

        <Box as="section" style={s.more} testID="welcome-reasons">
          <Text as="h2" style={s.partTitle}>Everything else a tracker should do</Text>
          <Box as="ul" style={s.points}>
            <Box as="li" style={s.point}>
              <Text as="h3" style={s.pointTitle}>Discover what to start</Text>
              <Text as="p" style={s.pointBody}>See what is airing this season, what people here add most and what they rate highest. Open any tag or creator to find more like it.</Text>
            </Box>
            <Box as="li" style={s.point}>
              <Text as="h3" style={s.pointTitle}>Lists and reviews</Text>
              <Text as="p" style={s.pointBody}>Group titles into lists, write what you thought, and share either one with a link that shows a proper preview.</Text>
            </Box>
            <Box as="li" style={s.point}>
              <Text as="h3" style={s.pointTitle}>A goal for the year</Text>
              <Text as="p" style={s.pointBody}>Set how many anime and manga you want to finish this year and watch the bar fill as you go.</Text>
            </Box>
          </Box>
        </Box>

        <Box as="section" style={s.close} testID="welcome-close">
          <Box style={s.closeText}>
            <Text as="h2" style={s.partTitle}>Start your list today</Text>
            <Text as="p" style={s.partBody}>Sign in with the Bluesky account you already have, or create one for free first. It takes one step, and everything you add is yours to keep.</Text>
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
      <SiteFooter />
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
