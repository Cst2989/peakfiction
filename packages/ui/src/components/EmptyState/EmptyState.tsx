import type { ReactNode } from 'react';
import { CoverArt } from '../CoverArt/CoverArt';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './EmptyState.styles';

export type EmptyStateProps = { title: string; body: string; /** Buttons that start whatever fills this space. */ actions?: ReactNode; testID?: string };

// Seeds chosen only for the drawings they produce: purple, yellow, and dark with a yellow ridge.
const FAN = ['Dusk', 'Screentone', 'Summit'] as const;

/** Shown in place of a list that has nothing in it yet. */
export function EmptyState({ title, body, actions, testID }: EmptyStateProps) {
  const s = useStyles(styles);
  return (
    <Box style={s.root} testID={testID}>
      <Box style={s.fan} hidden>
        <Box style={s.left}><CoverArt title={FAN[0]} size="sm" /></Box>
        <Box style={s.middle}><CoverArt title={FAN[1]} size="sm" /></Box>
        <Box style={s.right}><CoverArt title={FAN[2]} size="sm" /></Box>
      </Box>
      <Box style={s.text}>
        <Text as="h2" style={s.title}>{title}</Text>
        <Text as="p" style={s.body}>{body}</Text>
      </Box>
      {actions ? <Box style={s.actions}>{actions}</Box> : null}
    </Box>
  );
}
