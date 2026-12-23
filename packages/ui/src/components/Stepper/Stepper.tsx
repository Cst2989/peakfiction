'use client';
import { useEffect, useState } from 'react';
import { Button } from '../Button/Button';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { TextInput } from '../../primitives/TextInput';
import { styles } from './Stepper.styles';

export type StepperProps = {
  value: number;
  /** How many there are, when known. */
  total: number | null;
  /** False while the title is still coming out: the total may be behind, so it is not a limit. */
  totalFinal?: boolean;
  onChange: (value: number) => void;
  /** "Episode" or "Chapter". */
  unit: string;
  testID?: string;
};

const LIMIT = 100_000;

/** Set a count: one at a time, by typing the number, or straight to the latest. */
export function Stepper({ value, total, totalFinal = true, onChange, unit, testID = 'stepper' }: StepperProps) {
  const s = useStyles(styles);
  const max = total !== null && totalFinal ? total : LIMIT;
  // What is in the box while typing. It may be empty for a moment; the count itself never is.
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const type = (next: string) => {
    const digits = next.replace(/[^0-9]/g, '').slice(0, 6);
    setText(digits);
    if (digits !== '') onChange(Math.min(Number(digits), max));
  };
  const lower = unit.toLowerCase();
  return (
    <Box style={s.root}>
      <Box style={s.row}>
        <Button variant="secondary" size="sm" icon="minus" label={`One ${lower} fewer`} disabled={value <= 0} onPress={() => onChange(value - 1)} testID={`${testID}-minus`} />
        <Box style={s.field}>
          <TextInput style={s.input} kind="number" value={text} onChangeText={type} label={`${unit} you are on`} maxLength={6} testID={`${testID}-input`} />
        </Box>
        <Button variant="secondary" size="sm" icon="plus" label={`One ${lower} more`} disabled={value >= max} onPress={() => onChange(value + 1)} testID={`${testID}-plus`} />
        <Text style={s.value} live="polite" testID={`${testID}-value`}>{total !== null ? `${unit} ${value} of ${total}${totalFinal ? '' : '+'}` : `${unit} ${value}`}</Text>
      </Box>
      {total !== null && value < total ? (
        <Box style={s.row}>
          <Button variant="ghost" size="sm" onPress={() => onChange(total)} testID={`${testID}-latest`}>{totalFinal ? `Jump to the last ${lower} (${total})` : `Jump to the latest ${lower} (${total})`}</Button>
        </Box>
      ) : null}
      {total !== null && !totalFinal ? <Text style={s.note}>{`Still coming out. If you are past ${lower} ${total}, type the number you are on.`}</Text> : null}
    </Box>
  );
}
