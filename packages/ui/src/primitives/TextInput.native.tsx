import { useState } from 'react';
import { TextInput as RNTextInput } from 'react-native';
import { colors } from '@peakfiction/tokens';
import { nativeFont } from '../engine/native';
import { useThemeId } from '../engine/theme';
import { stylesOf } from '../engine/useStyles.native';
import type { TextInputProps } from './types';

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
      keyboardType={kind === 'handle' ? 'url' : kind === 'number' ? 'number-pad' : 'default'}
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
