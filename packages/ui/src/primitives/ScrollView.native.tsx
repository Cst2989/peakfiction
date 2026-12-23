import { ScrollView as RNScrollView } from 'react-native';
import { stylesOf, useInteraction } from '../engine/useStyles.native';
import type { ScrollViewProps } from './types';

export function ScrollView({ style, dynamic, children, testID, horizontal }: ScrollViewProps) {
  const interaction = useInteraction();
  return (
    <RNScrollView
      horizontal={horizontal}
      showsHorizontalScrollIndicator={false}
      style={horizontal ? { flexGrow: 0 } : { flex: 1 }}
      contentContainerStyle={[...stylesOf(style, interaction), dynamic]}
      testID={testID}
    >
      {children}
    </RNScrollView>
  );
}
