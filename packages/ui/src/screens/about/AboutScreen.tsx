'use client';
import { BackButton } from '../../components/BackButton/BackButton';
import type { ReactNode } from 'react';
import { Button } from '../../components/Button/Button';
import { Page } from '../../components/Page/Page';
import { SiteFooter } from '../../components/SiteFooter/SiteFooter';
import { useAppData } from '../../data/AppData';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { LegalLinks } from '../legal/LegalScreen';
import { styles } from './AboutScreen.styles';

export const REPO_URL = 'https://github.com/Cst2989/peakfiction';

const FACTS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Free', body: 'No paid tier, and nothing to unlock.' },
  { title: 'No ads, no trackers', body: 'We keep which days you used Peak Fiction and which features, to see what works. It is never shared or sold, and we never ask for an email.' },
  { title: 'Open source', body: 'Public code under AGPL-3.0. Run your own copy if you like.' },
  { title: 'Yours to keep', body: 'Your library is saved in your account, not in ours.' },
];

/** One named part of the page: its name in a rail on wide screens, its text beside it. */
function Topic({ title, children }: { title: string; children: ReactNode }) {
  const s = useStyles(styles);
  return (
    <Box as="section" style={s.section}>
      <Text as="h2" style={s.sectionTitle}>{title}</Text>
      <Box style={s.group}>{children}</Box>
    </Box>
  );
}

/** What Peak Fiction is, what happens to your data, and where the code lives. Plain statements only: each one is true of the code. */
export function AboutScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { signedOut } = useAppData();
  return (
    <Page testID="screen-about" topInset={topInset}>
      <BackButton to="/" />
      <Box style={s.head}>
        <Text as="h1" style={s.title}>A tracker where the list is yours</Text>
        <Text as="p" style={s.lead}>Peak Fiction is a tracker for anime and manga. You keep a library of what you watch and read, with your progress, scores out of 10 and reviews, and you find what to pick up next.</Text>
      </Box>

      <Box as="ul" style={s.facts} testID="about-facts">
        {FACTS.map((f) => (
          <Box as="li" key={f.title} style={s.fact}>
            <Text style={s.factTitle}>{f.title}</Text>
            <Text style={s.factBody}>{f.body}</Text>
          </Box>
        ))}
      </Box>

      <Box as="section" style={s.path} testID="about-path">
        <Text as="h2" style={s.pathTitle}>Where an entry goes when you save it</Text>
        <Box as="ul" style={s.stops}>
          <Box as="li" style={s.stop}>
            <Text style={s.stopStep}>First</Text>
            <Text style={s.stopTitle}>You mark an episode watched</Text>
            <Text style={s.stopBody}>On the site or in the app, signed in with your Bluesky or other AT Protocol account.</Text>
          </Box>
          <Box as="li" style={s.stopHome}>
            <Text style={s.stopStepHome}>Then, the original</Text>
            <Text style={s.stopTitle}>It is written to your account</Text>
            <Text style={s.stopBody}>The entry becomes a record on your own server, next to your posts. This is the copy that counts, and it is yours.</Text>
          </Box>
          <Box as="li" style={s.stop}>
            <Text style={s.stopStep}>Last</Text>
            <Text style={s.stopTitle}>We keep a copy to load fast</Text>
            <Text style={s.stopBody}>Peak Fiction reads the record back and shows it. If we went away, the original would still be in your account, readable by any other app.</Text>
          </Box>
        </Box>
      </Box>

      <Box style={s.sections}>
        <Topic title="Your library is yours">
          <Text as="p" style={s.text}>Peak Fiction is built on AT Protocol, the open network behind Bluesky. Every entry, score, review, list and yearly goal is saved as a record in your account, on your own server.</Text>
          <Text as="p" style={s.text}>Like posts on Bluesky, these records are public on the network, so other AT Protocol apps can read them. On Peak Fiction, your profile, activity, lists and reviews are shown only to people who are signed in. The one exception is the agent connection, which reads a library by its handle. Hidden lists are kept off your profile and out of the feed.</Text>
        </Topic>

        <Topic title="Privacy">
          <Text as="p" style={s.text}>We never see your password: you approve access on your own server. We do not ask for an email address, and there are no ads and no trackers. To see what works, we keep three things about each account that signs in: the days you opened Peak Fiction, which features you have used and on how many days, and the site that sent you here when the link said. We look at these as totals, they are never shared or sold, and no outside service receives them. They are deleted with your account.</Text>
          <Text as="p" style={s.text}>One cookie keeps you signed in, for up to 60 days, and a second protects the sign-in itself for a few minutes. To stop abuse, requests are counted by network address for a few minutes and then forgotten.</Text>
          <Text as="p" style={s.text}>Cover images load straight from the sites they belong to, so those sites see that your browser asked for them.</Text>
          <Text as="p" style={s.text}>The pick on the 3x3 page is chosen by an AI model from Anthropic. It is sent the nine titles you picked and a shortlist of candidates. It is not sent your handle or anything else about you.</Text>
          <Text as="p" style={s.text}>People you follow come from Bluesky. Peak Fiction has no follows of its own.</Text>
          <Text as="p" style={s.text}>The full text, with your rights and how to have your data removed:</Text>
          <LegalLinks />
        </Topic>

        <Topic title="Open source">
          <Text as="p" style={s.text}>The code is public under the GNU Affero General Public License, version 3. You can read it, run your own copy and change it, as long as your changes stay open too.</Text>
          <Text as="p" style={s.text}>Ideas and bug reports are welcome as issues on GitHub. The most wanted ones get built first.</Text>
          <Box style={s.actions}>
            <Button size="sm" variant="secondary" icon="link" href={REPO_URL} testID="about-repo">Source code on GitHub</Button>
            <Button size="sm" variant="secondary" href={`${REPO_URL}/blob/main/LICENSE`} testID="about-licence">Read the licence</Button>
            <Button size="sm" variant="secondary" href={`${REPO_URL}/issues`} testID="about-issues">Suggest something</Button>
          </Box>
        </Topic>

        <Topic title="Where the catalog comes from">
          <Text as="p" style={s.text}>Titles come from open catalogs: anime-offline-database, MangaBaka and Kitsu. Each is credited with its licence on the Account page. Peak Fiction is not affiliated with them, or with any streaming service or publisher.</Text>
          {signedOut ? null : (
            <Box style={s.actions}>
              <Button size="sm" variant="secondary" href="/more" testID="about-sources">See the sources</Button>
            </Box>
          )}
        </Topic>
      </Box>

      {signedOut ? (
        <Box as="section" style={s.close} testID="about-close">
          <Box style={s.closeText}>
            <Text as="h2" style={s.closeTitle}>Start your list</Text>
            <Text as="p" style={s.text}>Sign in with the Bluesky account you already have. Everything you add is yours to keep.</Text>
          </Box>
          <Box style={s.actions}>
            <Button href="/" testID="about-sign-in">Sign in</Button>
          </Box>
        </Box>
      ) : null}
      <SiteFooter except="about" />
    </Page>
  );
}
