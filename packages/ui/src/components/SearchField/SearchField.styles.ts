import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// The box is the visible field; the input inside it is bare. On web the box
// shows the focus ring when its input has focus (see .pf-input in base.css).
export const styles = defineStyles('SearchField', {
  slots: {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space[3],
      minHeight: t.layout.touchMin,
      paddingInline: t.space[4],
      borderRadius: t.radius.md,
      borderWidth: t.layout.borderControl,
      borderColor: t.color.lineStrong,
      backgroundColor: t.color.surfaceRaised,
    },
    icon: { width: t.layout.iconSm, height: t.layout.iconSm, color: t.color.inkMuted },
    input: { flex: 1, minHeight: t.layout.touchMin, textStyle: 'body', color: t.color.ink },
  },
});
