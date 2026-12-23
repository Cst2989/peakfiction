import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { styles } from './AppShell.styles';

/** Page frame: navigation plus the current screen. */
export function AppShell({ nav, children }: { nav: ReactNode; children: ReactNode }) {
  const s = useStyles(styles);
  return (
    <Box style={s.root}>
      {nav}
      <Box as="main" role="main" style={s.content}>{children}</Box>
    </Box>
  );
}
