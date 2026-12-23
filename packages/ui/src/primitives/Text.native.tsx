import { createContext, useContext } from 'react';
import { Text as RNText } from 'react-native';
import { colors } from '@peakfiction/tokens';
import { nativeFont } from '../engine/native';
import { useThemeId } from '../engine/theme';
import { stylesOf, useInteraction } from '../engine/useStyles.native';
import { a11yNative } from './a11y';
import type { TextProps } from './types';

const InsideText = createContext(false);

export function Text({ style, children, as, lang: _lang, numberOfLines, ...a11y }: TextProps) {
  const theme = useThemeId();
  const interaction = useInteraction();
  const nested = useContext(InsideText);
  // Same default as .pf-text on web: body text in ink. Text inside text inherits instead.
  const base = nested ? null : { fontFamily: nativeFont('sans', 500), fontSize: 15, lineHeight: 22, color: colors[theme].ink };
  const isHeading = as === 'h1' || as === 'h2' || as === 'h3';
  return (
    <RNText
      style={[base, ...stylesOf(style, interaction)]}
      numberOfLines={numberOfLines}
      maxFontSizeMultiplier={2}
      {...a11yNative(a11y)}
      {...(isHeading ? { role: 'heading' as const } : null)}
    >
      <InsideText.Provider value={true}>{children}</InsideText.Provider>
    </RNText>
  );
}
