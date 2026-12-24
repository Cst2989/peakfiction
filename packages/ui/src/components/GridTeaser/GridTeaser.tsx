'use client';
import { Button } from '../Button/Button';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './GridTeaser.styles';

/** Opens "My 3x3": nine titles you love in, one to try next out. */
export function GridTeaser({ stacked = false, testID = 'grid-teaser' }: { /** For a narrow column: the button goes under the words. */ stacked?: boolean; testID?: string }) {
  const s = useStyles(styles, { stacked });
  return (
    <Box style={s.root} testID={testID}>
      <Box style={s.lead}>
        <Box style={s.grid} hidden>
          {[0, 1, 2].map((row) => (
            <Box key={row} style={s.row}>
              {[0, 1, 2].map((col) => <Box key={col} style={row === 1 && col === 1 ? s.cellOn : s.cell} />)}
            </Box>
          ))}
        </Box>
        <Box style={s.text}>
          <Text as="h2" style={s.title}>My 3x3</Text>
          <Text style={s.body}>Pick nine you love. Get one to try next.</Text>
        </Box>
      </Box>
      <Box style={s.action}><Button size="sm" block={stacked} href="/discover/3x3" testID="grid-open">Build mine</Button></Box>
    </Box>
  );
}
