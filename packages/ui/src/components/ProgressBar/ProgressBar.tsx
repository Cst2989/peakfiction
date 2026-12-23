import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { styles } from './ProgressBar.styles';

export type ProgressBarProps = { value: number; max: number; /** Read by screen readers, such as "Episode 12 of 28". */ label: string };

export function ProgressBar({ value, max, label }: ProgressBarProps) {
  const s = useStyles(styles);
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  return (
    <Box style={s.root} role="progressbar" label={label}>
      <Box style={s.fill} dynamic={{ width: `${pct}%` }} />
    </Box>
  );
}
