import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { EndReached } from '../../primitives/EndReached';

export type FeedListProps<T> = {
  items: readonly T[];
  keyOf: (item: T) => string;
  render: (item: T, index: number) => ReactNode;
  estimate: number;
  onEnd: () => void;
  onAtTop?: (atTop: boolean) => void;
  restoreKey: string;
  label: string;
  testID?: string;
};

/**
 * Phone: the rows, one after another, inside the screen's own scroll view. The screen stays
 * mounted behind whatever is pushed over it, so where the reader was is kept for free.
 * Drawing only the rows on screen needs the whole screen to become one list: not done yet.
 */
export function FeedList<T>({ items, keyOf, render, onEnd, onAtTop, label, testID }: FeedListProps<T>) {
  // The phone has no cheap way to know the scroll position from here: treat the reader as at the top.
  useEffect(() => {
    onAtTop?.(true);
  }, [onAtTop]);
  return (
    <View accessibilityRole="list" accessibilityLabel={label} testID={testID}>
      {items.map((item, index) => <View key={keyOf(item)}>{render(item, index)}</View>)}
      <EndReached key={items.length} onReach={onEnd} testID={testID ? `${testID}-end` : undefined} />
    </View>
  );
}
