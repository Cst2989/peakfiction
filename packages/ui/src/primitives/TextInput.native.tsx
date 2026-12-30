import { useState } from 'react';
import { Platform, TextInput as RNTextInput } from 'react-native';
import { colors } from '@peakfiction/tokens';
import { nativeFont } from '../engine/native';
import { useThemeId } from '../engine/theme';
import { stylesOf } from '../engine/useStyles.native';
import type { TextInputProps } from './types';

// The iPhone number pad has no return key, and the Done bar the system floats over it swallows taps on
// whatever sits behind, such as the button under the field. This keyboard has digits first and a return key.
const NUMBER_KEYS = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'number-pad';

export function TextInput({ style, value, onChangeText, label, placeholder, onSubmit, autoFocus, kind = 'text', multiline, maxLength, testID }: TextInputProps) {
  const theme = useThemeId();
  const [focused, setFocused] = useState(false);
  const base = { fontFamily: nativeFont('sans', 500), fontSize: 15, color: colors[theme].ink };
  return (
    <RNTextInput
      style={[base, ...stylesOf(style, { pressed: false, disabled: false, focused })]}
      value={value}
      onChangeText={onChangeText}
      onSubmitEditing={onSubmit}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityLabel={label}
      placeholder={placeholder}
      placeholderTextColor={colors[theme]['ink-muted']}
      autoFocus={autoFocus}
      autoCorrect={kind === 'text'}
      autoCapitalize={kind === 'text' ? 'sentences' : 'none'}
      keyboardType={kind === 'handle' ? 'url' : kind === 'number' ? NUMBER_KEYS : 'default'}
      returnKeyType={multiline ? 'default' : kind === 'search' ? 'search' : kind === 'handle' ? 'go' : 'done'}
      multiline={multiline}
      maxLength={maxLength}
      textAlignVertical={multiline ? 'top' : 'auto'}
      clearButtonMode={kind === 'number' ? 'never' : 'while-editing'}
      selectTextOnFocus={kind === 'number'}
      testID={testID}
    />
  );
}
