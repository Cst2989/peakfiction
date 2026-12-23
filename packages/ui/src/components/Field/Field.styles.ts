import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// A text field: the box is what you see, the input inside is bare. On web the
// box shows the focus ring when its input has focus (see .pf-input in base.css).
export const styles = defineStyles('Field', {
  slots: {
    root: {
      flexDirection: 'row',
      minHeight: t.layout.touchMin,
      paddingInline: t.space[4],
      borderRadius: t.radius.md,
      borderWidth: t.layout.borderControl,
      borderColor: t.color.lineStrong,
      backgroundColor: t.color.surfaceRaised,
    },
    input: { flex: 1, minHeight: t.layout.touchMin, textStyle: 'body', color: t.color.ink },
  },
  variants: {
    multiline: {
      true: { root: { paddingBlock: t.space[3] }, input: { minHeight: t.layout.coverWMd } },
      false: { root: { alignItems: 'center' } },
    },
  },
});
