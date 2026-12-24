import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { groupStyles, styles } from './Tag.styles';

/**
 * One value of several, as a small pill. `accent` is for the values that describe the title most, such as genres.
 * With `href` it opens the page of everything that shares the value.
 */
export function Tag({ children, tone = 'plain', href, label }: { children: string; tone?: 'plain' | 'accent'; href?: string; /** What opening it shows, for screen readers. */ label?: string }) {
  const s = useStyles(styles, { tone });
  if (href) return <Box as="li"><Pressable style={s.root} href={href} label={label ?? children}><Text style={s.label}>{children}</Text></Pressable></Box>;
  return <Box as="li" style={s.root}><Text style={s.label}>{children}</Text></Box>;
}

export function TagGroup({ children, label, testID }: { children: ReactNode; /** What the tags are, for screen readers. */ label: string; testID?: string }) {
  const s = useStyles(groupStyles);
  return <Box as="ul" style={s.root} label={label} testID={testID}>{children}</Box>;
}
