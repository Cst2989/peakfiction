import { useWindowDimensions } from 'react-native';
import { breakpointFor } from './defineStyles';
import type { ActiveBreakpoint } from './types';

export function useBreakpoint(): ActiveBreakpoint | null {
  return breakpointFor(useWindowDimensions().width);
}
