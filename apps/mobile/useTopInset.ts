import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBreakpoint } from '@peakfiction/ui';

/** Space to leave above a screen. None on large screens: the top bar already clears the status bar. */
export function useTopInset(): number {
  const insets = useSafeAreaInsets();
  return useBreakpoint() === 'lg' ? 0 : insets.top;
}
