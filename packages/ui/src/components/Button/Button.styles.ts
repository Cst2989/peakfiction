import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Touch sizes below 1024px (44 and 36). Pointer sizes from 1024px (36 and 32):
// a desktop page is read with a mouse, and 44px controls make it look like a blown-up phone.
export const styles = defineStyles('Button', {
  slots: {
    root: {
      minHeight: t.layout.touchMin,
      paddingInline: t.space[4],
      borderRadius: t.radius.md,
      borderWidth: t.layout.borderControl,
      borderColor: 'transparent',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space[2],
    },
    label: { textStyle: 'button', color: t.color.ink },
    icon: { width: t.layout.iconSm, height: t.layout.iconSm, color: t.color.ink },
  },
  variants: {
    variant: {
      primary: {
        root: { backgroundColor: t.color.summit },
        label: { color: t.color.onSummit },
        icon: { color: t.color.onSummit },
      },
      secondary: { root: { borderColor: t.color.lineStrong } },
      ghost: {},
      danger: {
        root: { borderColor: t.color.danger },
        label: { color: t.color.danger },
        icon: { color: t.color.danger },
      },
    },
    size: {
      md: {},
      sm: { root: { minHeight: t.layout.controlCompact, paddingInline: t.space[3] }, label: { textStyle: 'button-sm' } },
    },
    block: { true: { root: { alignSelf: 'stretch' } } },
    iconOnly: { true: { root: { width: t.layout.touchMin, paddingInline: 0 } } },
  },
  compoundVariants: [{ when: { iconOnly: true, size: 'sm' }, styles: { root: { width: t.layout.controlCompact } } }],
  media: {
    lg: {
      slots: { root: { minHeight: t.layout.controlCompact } },
      variants: {
        size: { sm: { root: { minHeight: t.layout.controlDense } } },
        iconOnly: { true: { root: { width: t.layout.controlCompact } } },
      },
    },
  },
  states: {
    pressed: { root: { transform: [{ scale: 0.97 }] } },
    disabled: {
      root: { backgroundColor: t.color.surfaceRaised, borderColor: 'transparent', opacity: 1 },
      label: { color: t.color.inkFaint },
      icon: { color: t.color.inkFaint },
    },
  },
  variantStates: {
    variant: {
      primary: { hovered: { root: { opacity: 0.88 } } },
      secondary: { hovered: { root: { backgroundColor: t.color.surfaceRaised } } },
      ghost: { hovered: { root: { backgroundColor: t.color.surfaceRaised } } },
      danger: { hovered: { root: { backgroundColor: t.color.surfaceRaised } } },
    },
  },
});
