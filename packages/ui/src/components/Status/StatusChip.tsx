import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { chipStyles, dotStyles } from './Status.styles';
import { statusWord } from './status';
import type { Media, Status } from './status';

export function StatusDot({ status }: { status: Status }) {
  const s = useStyles(dotStyles, { status });
  return (
    <Box style={s.root} hidden>
      <Box style={s.part} />
      <Box style={s.part} />
      <Box style={s.slash} />
    </Box>
  );
}

export type StatusChipProps = { status: Status; media?: Media | 'any'; look?: 'plain' | 'outline' };

/** A status: its dot and its word, never the colour alone. */
export function StatusChip({ status, media = 'any', look = 'plain' }: StatusChipProps) {
  const s = useStyles(chipStyles, { look });
  return (
    <Box style={s.root}>
      <StatusDot status={status} />
      <Text style={s.label}>{statusWord(status, media)}</Text>
    </Box>
  );
}
