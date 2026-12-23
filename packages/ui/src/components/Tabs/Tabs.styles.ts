import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('Tabs', {
  slots: { list: { flexDirection: 'row', gap: t.space[2] } },
});

// The selected tab flips to ink on bg: a change of fill and border, not of hue,
// so the filter row never competes with the purple primary action.
export const tabStyles = defineStyles('Tab', {
  slots: {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space[2],
      minHeight: t.layout.tabHeight,
      paddingInline: t.space[4],
      borderRadius: t.radius.pill,
      borderWidth: t.layout.borderControl,
      borderColor: t.color.lineStrong,
    },
    label: { textStyle: 'button', color: t.color.ink },
    count: { textStyle: 'count', color: t.color.inkMuted },
  },
  variants: {
    selected: {
      true: { root: { backgroundColor: t.color.ink, borderColor: t.color.ink }, label: { color: t.color.bg }, count: { color: t.color.bg } },
      false: {},
    },
  },
  media: { lg: { slots: { root: { minHeight: t.layout.controlDense, paddingInline: t.space[3] }, label: { textStyle: 'button-sm' } } } },
  variantStates: { selected: { false: { hovered: { root: { backgroundColor: t.color.surfaceRaised } } } } },
});
