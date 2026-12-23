import { useState } from 'react';
import { Pressable as RNPressable } from 'react-native';
import { InteractionContext, stylesOf } from '../engine/useStyles.native';
import { a11yNative } from './a11y';
import { useLinkConfig } from './LinkProvider';
import type { PressableProps } from './types';

/** Native: tracks pressed, focused and disabled, and shares them with child slots. */
export function Pressable({ style, children, onPress, href, disabled = false, ...a11y }: PressableProps) {
  const { navigate } = useLinkConfig();
  const [focused, setFocused] = useState(false);
  const handlePress = () => {
    onPress?.();
    if (href !== undefined && !onPress) navigate?.(href);
  };
  return (
    <RNPressable
      onPress={handlePress}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => stylesOf(style, { pressed, disabled, focused })}
      {...a11yNative({ role: href !== undefined ? 'link' : 'button', ...a11y })}
      aria-disabled={disabled}
    >
      {({ pressed }) => (
        <InteractionContext.Provider value={{ pressed, disabled, focused }}>{children}</InteractionContext.Provider>
      )}
    </RNPressable>
  );
}
