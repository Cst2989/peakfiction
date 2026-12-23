import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './Panel.styles';

export type PanelProps = { title: string; body: string; action: ReactNode };

export function Panel({ title, body, action }: PanelProps) {
  const s = useStyles(styles);
  return (
    <Box as="section" style={s.root}>
      <Box style={s.text}>
        <Text as="h2" style={s.title}>{title}</Text>
        <Text as="p" style={s.body}>{body}</Text>
      </Box>
      <Box style={s.actions}>{action}</Box>
    </Box>
  );
}
