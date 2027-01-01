import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Below 1024px: a bottom tab bar, icon over label.
// From 1024px: a top bar, as wide as the page content. Wordmark, text links, and
// Search drawn as a field, so the page under it keeps its full width for columns.
export const navStyles = defineStyles('AppNav', {
  slots: {
    root: { backgroundColor: t.color.surface, borderTopWidth: 1, borderColor: t.color.line },
    inner: { flexDirection: 'row' },
    brand: { display: 'none', flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    mark: { width: t.layout.controlDense, height: t.layout.controlDense },
    brandText: { textStyle: 'wordmark', color: t.color.ink },
    list: { flexDirection: 'row', flexGrow: 1, flexBasis: 0 },
  },
  media: {
    lg: {
      slots: {
        root: { borderTopWidth: 0, borderBottomWidth: 1 },
        inner: {
          alignItems: 'center',
          alignSelf: 'center',
          width: '100%',
          maxWidth: t.layout.contentMax,
          height: t.layout.topbarHeight,
          paddingInline: t.space[6],
          gap: t.space[5],
        },
        brand: { display: 'flex' },
        list: { alignItems: 'center', gap: t.space[1] },
      },
    },
  },
});

export const itemStyles = defineStyles('AppNavItem', {
  slots: {
    cell: { flexGrow: 1, flexBasis: 0 },
    root: { minHeight: t.layout.tabbarHeight, alignItems: 'center', justifyContent: 'center', gap: t.space[1] },
    icon: { width: 24, height: 24, color: t.color.inkMuted },
    label: { textStyle: 'tab', color: t.color.inkMuted },
    hint: { display: 'none', flex: 1 },
    hintText: { textStyle: 'body-sm', color: t.color.inkMuted },
    marker: {
      position: 'absolute',
      top: 0,
      insetInlineStart: '30%',
      width: '40%',
      height: t.layout.barHeight,
      backgroundColor: 'transparent',
    },
  },
  variants: {
    current: {
      true: { icon: { color: t.color.summit }, label: { color: t.color.summit }, marker: { backgroundColor: t.color.summit } },
    },
    kind: { link: {}, search: {} },
  },
  media: {
    lg: {
      slots: {
        cell: { flexGrow: 0, flexBasis: 'auto' },
        root: { flexDirection: 'row', minHeight: t.layout.topbarHeight, paddingInline: t.space[3], gap: t.space[2] },
        icon: { display: 'none' },
        label: { textStyle: 'nav', color: t.color.inkMuted },
        marker: { top: 'auto', bottom: 0, insetInlineStart: t.space[3], insetInlineEnd: t.space[3], width: 'auto' },
      },
      variants: {
        // On desktop only the marker is purple. The label just goes from muted to ink.
        current: { true: { label: { color: t.color.ink } } },
        kind: {
          search: {
            cell: { flexGrow: 1, flexBasis: 0, paddingInline: t.space[3] },
            root: {
              justifyContent: 'flex-start',
              minHeight: t.layout.controlCompact,
              maxWidth: t.layout.fieldMax,
              borderRadius: t.radius.md,
              backgroundColor: t.color.surfaceRaised,
            },
            icon: { display: 'flex', width: t.layout.iconSm, height: t.layout.iconSm, color: t.color.inkMuted },
            label: { display: 'none' },
            hint: { display: 'flex' },
            marker: { display: 'none' },
          },
        },
      },
    },
  },
  states: { hovered: { label: { color: t.color.ink } } },
});

// Signed out there is no menu. Wide screens keep a slim bar with the name and the way in; phones show the page alone.
export const guestStyles = defineStyles('GuestNav', {
  slots: {
    root: { display: 'none', backgroundColor: t.color.surface, borderBottomWidth: 1, borderColor: t.color.line },
    inner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    brand: { flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    mark: { width: t.layout.controlDense, height: t.layout.controlDense },
    brandText: { textStyle: 'wordmark', color: t.color.ink },
    start: { flexDirection: 'row', alignItems: 'center', gap: t.space[5] },
  },
  media: {
    lg: {
      slots: {
        root: { display: 'flex' },
        inner: { alignSelf: 'center', width: '100%', maxWidth: t.layout.contentMax, height: t.layout.topbarHeight, paddingInline: t.space[6] },
      },
    },
  },
});
