import { Button } from '../../components/Button/Button';
import { Page } from '../../components/Page/Page';
import { Section } from '../../components/Section/Section';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './AboutScreen.styles';

export const REPO_URL = 'https://github.com/Cst2989/peakfiction';

/** What Peak Fiction is, what happens to your data, and where the code lives. Plain statements only: each one is true of the code. */
export function AboutScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  return (
    <Page testID="screen-about" topInset={topInset}>
      <Box style={s.column}>
        <Text as="h1" style={s.title}>About Peak Fiction</Text>
        <Text as="p" style={s.lead}>Peak Fiction is a tracker for anime and manga. You keep a library of what you watch and read, with your progress, scores out of 10 and reviews, and you find what to pick up next.</Text>

        <Section title="Your library is yours">
          <Box style={s.group}>
            <Text as="p" style={s.text}>Peak Fiction is built on AT Protocol, the open network behind Bluesky. You sign in with your Bluesky or other AT Protocol account, and every entry, score, review, list and yearly goal is saved as a record in that account, on your own server.</Text>
            <Text as="p" style={s.text}>We keep a copy so pages load fast. If Peak Fiction went away, your library would still be in your account, readable by any other app.</Text>
            <Text as="p" style={s.text}>Like posts on Bluesky, these records are public on the network, so other AT Protocol apps can read them. On Peak Fiction, your profile, activity, lists and reviews are shown only to people who are signed in. The one exception is the agent connection, which reads a library by its handle. Hidden lists are kept off your profile and out of the feed.</Text>
          </Box>
        </Section>

        <Section title="Privacy">
          <Box style={s.group}>
            <Text as="p" style={s.text}>We never see your password: you approve access on your own server. We do not ask for an email address, and there are no ads, no analytics and no trackers.</Text>
            <Text as="p" style={s.text}>One cookie keeps you signed in, for up to 60 days. To stop abuse, requests are counted by network address for a few minutes and then forgotten.</Text>
            <Text as="p" style={s.text}>Cover images load straight from the sites they belong to, so those sites see that your browser asked for them.</Text>
            <Text as="p" style={s.text}>The pick on the 3x3 page is chosen by an AI model from Anthropic. It is sent the nine titles you picked and a shortlist of candidates. It is not sent your handle or anything else about you.</Text>
            <Text as="p" style={s.text}>People you follow come from Bluesky. Peak Fiction has no follows of its own.</Text>
          </Box>
        </Section>

        <Section title="Open source">
          <Box style={s.group}>
            <Text as="p" style={s.text}>The code is public under the GNU Affero General Public License, version 3. You can read it, run your own copy and change it, as long as your changes stay open too.</Text>
            <Text as="p" style={s.text}>Ideas and bug reports are welcome as issues on GitHub. The most wanted ones get built first.</Text>
            <Box style={s.actions}>
              <Button size="sm" variant="secondary" icon="link" href={REPO_URL} testID="about-repo">Source code on GitHub</Button>
              <Button size="sm" variant="secondary" href={`${REPO_URL}/blob/main/LICENSE`} testID="about-licence">Read the licence</Button>
              <Button size="sm" variant="secondary" href={`${REPO_URL}/issues`} testID="about-issues">Suggest something</Button>
            </Box>
          </Box>
        </Section>

        <Section title="Where the catalog comes from">
          <Box style={s.group}>
            <Text as="p" style={s.text}>Titles come from open catalogs: anime-offline-database, MangaBaka and Kitsu. Each is credited with its licence on the Account page. Peak Fiction is not affiliated with them, or with any streaming service or publisher.</Text>
            <Box style={s.actions}>
              <Button size="sm" variant="secondary" href="/more" testID="about-sources">See the sources</Button>
            </Box>
          </Box>
        </Section>
      </Box>
    </Page>
  );
}
