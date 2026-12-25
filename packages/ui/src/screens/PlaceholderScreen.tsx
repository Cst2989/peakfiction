import { Button } from '../components/Button/Button';
import { Page } from '../components/Page/Page';
import { useStyles } from '../engine/useStyles';
import { Box } from '../primitives/Box';
import { Text } from '../primitives/Text';
import { styles } from './PlaceholderScreen.styles';

export type PlaceholderScreenProps = { id: string; title: string; blurb: string; action?: { label: string; href: string }; topInset?: number };

/** A screen that is not built yet: its name, what it will hold, and at most one way forward. */
export function PlaceholderScreen({ id, title, blurb, action, topInset }: PlaceholderScreenProps) {
  const s = useStyles(styles);
  return (
    <Page testID={`screen-${id}`} topInset={topInset}>
      <Box style={s.root}>
        <Text as="h1" style={s.title}>{title}</Text>
        <Text as="p" style={s.blurb}>{blurb}</Text>
        {action ? (
          <Box style={s.actions}>
            <Button size="sm" href={action.href}>{action.label}</Button>
          </Box>
        ) : null}
      </Box>
    </Page>
  );
}
