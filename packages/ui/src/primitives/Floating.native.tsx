import { View } from 'react-native';
import type { FloatingProps } from './types';

/** Native: holds its children over the screen near the bottom, clear of the tab bar. Presses pass through around them. */
export function Floating({ children }: FloatingProps) {
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 104, alignItems: 'center', paddingHorizontal: 16 }}>
      {children}
    </View>
  );
}
