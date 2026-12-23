import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const groupStyles = defineStyles('ChoiceGroup', {
  slots: { root: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] } },
});

// One option in a set where exactly one is on. Selected flips to ink on bg,
// the same way the filter tabs do, so purple stays with the one main action.
export const styles = defineStyles('Choice', {
  slots: {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space[2],
      minHeight: t.layout.touchMin,
      paddingInline: t.space[4],
      borderRadius: t.radius.pill,
      borderWidth: t.layout.borderControl,
      borderColor: t.color.lineStrong,
    },
    label: { textStyle: 'button', color: t.color.ink },
  },
  variants: {
    selected: {
      true: { root: { backgroundColor: t.color.ink, borderColor: t.color.ink }, label: { color: t.color.bg } },
      false: {},
    },
    // A number on its own: a square, so ten of them line up.
    shape: {
      pill: {},
      square: { root: { paddingInline: 0, width: t.layout.touchMin, borderRadius: t.radius.md }, label: { textStyle: 'score-sm' } },
    },
  },
  media: {
    lg: {
      slots: { root: { minHeight: t.layout.controlCompact }, label: { textStyle: 'button-sm' } },
      variants: { shape: { square: { root: { width: t.layout.controlCompact } } } },
    },
  },
  variantStates: { selected: { false: { hovered: { root: { backgroundColor: t.color.surfaceRaised } } } } },
});
