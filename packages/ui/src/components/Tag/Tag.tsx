import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { groupStyles, styles } from './Tag.styles';

/** One value of several, as a small pill. `accent` is for the values that describe the title most, such as genres. */
export function Tag({ children, tone = 'plain' }: { children: string; tone?: 'plain' | 'accent' }) {
  const s = useStyles(styles, { tone });
  return <Box as="li" style={s.root}><Text style={s.label}>{children}</Text></Box>;
}

export function TagGroup({ children, label, testID }: { children: ReactNode; /** What the tags are, for screen readers. */ label: string; testID?: string }) {
  const s = useStyles(groupStyles);
  return <Box as="ul" style={s.root} label={label} testID={testID}>{children}</Box>;
}
