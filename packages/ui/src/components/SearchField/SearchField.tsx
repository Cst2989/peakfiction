import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Icon } from '../../primitives/Icon';
import { TextInput } from '../../primitives/TextInput';
import { styles } from './SearchField.styles';

export type SearchFieldProps = { value: string; onChangeText: (text: string) => void; label: string; placeholder?: string; autoFocus?: boolean; testID?: string };

export function SearchField({ value, onChangeText, label, placeholder, autoFocus, testID }: SearchFieldProps) {
  const s = useStyles(styles);
  return (
    <Box style={s.root}>
      <Icon name="search" style={s.icon} />
      <TextInput style={s.input} kind="search" value={value} onChangeText={onChangeText} label={label} placeholder={placeholder} autoFocus={autoFocus} testID={testID} />
    </Box>
  );
}
