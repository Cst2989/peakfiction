import { useEffect, useRef } from 'react';
import type { ElementRef } from 'react';
import { Dimensions, View } from 'react-native';
import type { EndReachedProps } from './types';

/**
 * Native: an invisible marker. There is no "came into view" event for a view inside
 * a plain scroll view, so its place on screen is checked a few times a second.
 */
export function EndReached({ onReach, testID }: EndReachedProps) {
  const ref = useRef<ElementRef<typeof View>>(null);
  const latest = useRef(onReach);
  latest.current = onReach;
  useEffect(() => {
    const timer = setInterval(() => {
      ref.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        // A view that is not laid out yet measures as all zeroes.
        if ((y !== 0 || h !== 0) && y < Dimensions.get('window').height + 600) latest.current();
      });
    }, 400);
    return () => clearInterval(timer);
  }, []);
  return <View ref={ref} style={{ height: 1 }} collapsable={false} accessible={false} testID={testID} />;
}
