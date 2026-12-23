import { Button } from '../components/Button/Button';
import { CoverArt } from '../components/CoverArt/CoverArt';
import { Page } from '../components/Page/Page';
import { ProgressBar } from '../components/ProgressBar/ProgressBar';
import { Score } from '../components/Score/Score';
import { Section } from '../components/Section/Section';
import { useStyles } from '../engine/useStyles';
import { Box } from '../primitives/Box';
import { Text } from '../primitives/Text';
import { styles } from './GalleryScreen.styles';

/** Every component in every variant, for checking the two platforms against each other. Not a product screen. */
export function GalleryScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  return (
    <Page testID="screen-gallery" topInset={topInset}>
      <Text as="h1" style={s.title}>Gallery</Text>
      <Section title="Button">
        <Box style={s.row}>
          <Button icon="plus">Add to My Fiction</Button>
          <Button variant="secondary">Write a review</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Remove</Button>
          <Button icon="plus" label="Add episode" />
          <Button disabled>Saving…</Button>
        </Box>
      </Section>
      <Section title="Button, small">
        <Box style={s.row}>
          <Button size="sm" icon="import">Import from MyAnimeList</Button>
          <Button size="sm" variant="secondary" icon="check">Episode 13</Button>
          <Button size="sm" variant="ghost">Cancel</Button>
          <Button size="sm" variant="secondary" lang="ja">マイフィクションに追加</Button>
        </Box>
      </Section>
      <Section title="Cover art">
        <Box style={s.covers}>
          <CoverArt title="Frieren: Beyond Journey's End" size="md" />
          <CoverArt title="Chainsaw Man" size="md" />
          <CoverArt title="Dandadan" size="feed" />
          <CoverArt title="Vinland Saga" size="sm" />
          <CoverArt title="Blue Lock" size="xs" />
        </Box>
      </Section>
      <Section title="Score">
        <Box style={s.row}>
          <Score value={10} />
          <Score value={9} />
          <Score value={5} />
        </Box>
      </Section>
      <Section title="Progress bar">
        <Box style={s.narrow}>
          <ProgressBar value={12} max={28} label="Episode 12 of 28" />
        </Box>
      </Section>
    </Page>
  );
}
