import { ScrollView as RNScrollView } from 'react-native';
import { stylesOf, useInteraction } from '../engine/useStyles.native';
import type { ScrollViewProps } from './types';

export function ScrollView({ style, dynamic, children, testID, horizontal }: ScrollViewProps) {
  const interaction = useInteraction();
  return (
    <RNScrollView
      horizontal={horizontal}
      showsHorizontalScrollIndicator={false}
      // A tap on a button while the keyboard is up presses the button. Without this the first tap only closes the keyboard.
      keyboardShouldPersistTaps="handled"
      // The keyboard must not hide the field being typed in or the button under it: the page makes room
      // for it and scrolls the field into view. Dragging the page down puts the keyboard away.
      automaticallyAdjustKeyboardInsets={!horizontal}
      keyboardDismissMode="interactive"
      style={horizontal ? { flexGrow: 0 } : { flex: 1 }}
      contentContainerStyle={[...stylesOf(style, interaction), dynamic]}
      testID={testID}
    >
      {children}
    </RNScrollView>
  );
}
