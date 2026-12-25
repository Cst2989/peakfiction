import { KeyboardAvoidingView, Modal, Platform, Pressable as NativePressable, StyleSheet } from 'react-native';
import { stylesOf, useInteraction } from '../engine/useStyles.native';
import type { OverlayProps } from './types';

/** Native: a see-through modal over the screen. The back button or a press outside the content closes it. */
export function Overlay({ open, onClose, style, children, label, testID }: OverlayProps) {
  const interaction = useInteraction();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} accessibilityLabel={label} testID={testID}>
      <KeyboardAvoidingView style={StyleSheet.absoluteFill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <NativePressable style={[StyleSheet.absoluteFill, ...stylesOf(style, interaction)]} onPress={onClose} accessible={false}>
          {/* A press on the content itself must not close it. */}
          <NativePressable onPress={() => undefined} accessible={false}>{children}</NativePressable>
        </NativePressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
