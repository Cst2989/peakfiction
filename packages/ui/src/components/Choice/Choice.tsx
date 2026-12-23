import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { groupStyles, styles } from './Choice.styles';

export type ChoiceProps = { selected: boolean; onPress: () => void; label?: string; shape?: 'pill' | 'square'; before?: ReactNode; children: string; testID?: string };

/** One option of a set. Announced as a toggle button that is on or off. */
export function Choice({ selected, onPress, label, shape = 'pill', before, children, testID }: ChoiceProps) {
  const s = useStyles(styles, { selected, shape });
  return (
    <Pressable style={s.root} pressed={selected} onPress={onPress} label={label} testID={testID}>
      {before}
      <Text style={s.label}>{children}</Text>
    </Pressable>
  );
}

/** Lays options out in a row that wraps. */
export function ChoiceGroup({ children, testID }: { children: ReactNode; testID?: string }) {
  const s = useStyles(groupStyles);
  return <Box style={s.root} testID={testID}>{children}</Box>;
}
