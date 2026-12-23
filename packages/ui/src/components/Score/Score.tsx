import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './Score.styles';

const WORDS = ['', 'Appalling', 'Horrible', 'Very bad', 'Bad', 'Average', 'Fine', 'Good', 'Very good', 'Masterpiece', 'Peak fiction'] as const;
export const scoreWord = (value: number): string => WORDS[value] ?? '';

/** A 1 to 10 score, always with its word. Read as "Score 9 out of 10". */
export function Score({ value, showWord = true }: { value: number; showWord?: boolean }) {
  const s = useStyles(styles);
  return (
    <Box style={s.root} role="img" label={`Score ${value} out of 10, ${scoreWord(value)}`}>
      <Text style={s.n} hidden>{String(value)}</Text>
      {showWord ? <Text style={value === 10 ? s.peak : s.word} hidden>{scoreWord(value)}</Text> : null}
    </Box>
  );
}
