import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { TextInput } from '../../primitives/TextInput';
import type { TextInputProps } from '../../primitives/types';
import { styles } from './Field.styles';

export type FieldProps = Omit<TextInputProps, 'style'>;

/** A text field. `label` is required: the placeholder is only a hint. */
export function Field({ multiline, ...input }: FieldProps) {
  const s = useStyles(styles, { multiline: Boolean(multiline) });
  return (
    <Box style={s.root}>
      <TextInput style={s.input} multiline={multiline} {...input} />
    </Box>
  );
}
