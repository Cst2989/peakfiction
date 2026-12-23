import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { stylesOf, useInteraction } from '../engine/useStyles.native';
import type { PulseProps } from './types';

/** Native: a region that is still loading. Its children fade in and out, unless the person asked for less motion. */
export function Pulse({ style, children, label = 'Loading', testID }: PulseProps) {
  const interaction = useInteraction();
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!live || reduce) return;
      loop = Animated.loop(Animated.sequence([
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]));
      loop.start();
    });
    return () => { live = false; loop?.stop(); };
  }, [opacity]);
  return (
    <Animated.View style={[...stylesOf(style, interaction), { opacity }]} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} testID={testID}>
      {children}
    </Animated.View>
  );
}
