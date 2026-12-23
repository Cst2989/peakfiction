import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { linkStyles, styles } from './Section.styles';

export type SectionProps = { title: string; action?: { label: string; href: string }; children: ReactNode };

/** A named group of content, with an optional link to the full list. */
export function Section({ title, action, children }: SectionProps) {
  const s = useStyles(styles);
  const l = useStyles(linkStyles);
  return (
    <Box as="section" style={s.root}>
      <Box style={s.head}>
        <Box style={s.name}>
          <Box style={s.mark} hidden />
          <Text as="h2" style={s.title}>{title}</Text>
        </Box>
        {action ? (
          <Pressable style={l.root} href={action.href}>
            <Text style={l.label}>{action.label}</Text>
          </Pressable>
        ) : null}
      </Box>
      <Box style={s.body}>{children}</Box>
    </Box>
  );
}
