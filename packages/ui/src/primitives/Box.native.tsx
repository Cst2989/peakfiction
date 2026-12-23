import { View } from 'react-native';
import { stylesOf, useInteraction } from '../engine/useStyles.native';
import { a11yNative } from './a11y';
import type { BoxProps } from './types';

export function Box({ style, dynamic, children, as: _as, ...a11y }: BoxProps) {
  const interaction = useInteraction();
  return (
    <View style={[...stylesOf(style, interaction), dynamic]} {...a11yNative(a11y)}>
      {children}
    </View>
  );
}
