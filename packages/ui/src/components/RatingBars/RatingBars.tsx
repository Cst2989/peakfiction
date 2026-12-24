import { ProgressBar } from '../ProgressBar/ProgressBar';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './RatingBars.styles';

/** `distribution[0]` is how many gave a 1, `distribution[9]` how many gave a 10. */
export function RatingBars({ distribution, testID }: { distribution: readonly number[]; testID?: string }) {
  const s = useStyles(styles);
  const total = distribution.reduce((sum, n) => sum + n, 0);
  return (
    <Box style={s.root} testID={testID}>
      {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((score) => {
        const n = distribution[score - 1] ?? 0;
        const pct = total > 0 ? Math.round((n / total) * 100) : 0;
        return (
          <Box key={score} style={s.row}>
            <Text style={s.score} hidden>{String(score)}</Text>
            <Box style={s.bar}><ProgressBar value={n} max={Math.max(total, 1)} label={`Score ${score}: ${n} ${n === 1 ? 'person' : 'people'}, ${pct} percent`} /></Box>
            <Text style={s.count} numberOfLines={1} hidden>{String(n)}</Text>
          </Box>
        );
      })}
    </Box>
  );
}
