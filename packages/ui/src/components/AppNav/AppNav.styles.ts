import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Below 1024px: a bottom tab bar, icon over label.
// From 1024px: a top bar, as wide as the page content. Wordmark, text links, and
// Search drawn as a field, so the page under it keeps its full width for columns.
export const navStyles = defineStyles('AppNav', {
  slots: {
    root: { backgroundColor: t.color.surface, borderTopWidth: 1, borderColor: t.color.line },
    inner: { flexDirection: 'row' },
    brand: { display: 'none', flexDirection: 'row' },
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
    iconBox: { position: 'relative', paddingInline: t.space[2], paddingTop: t.space[1] },
    icon: { width: 24, height: 24, color: t.color.inkMuted },
    badge: {
      position: 'absolute',
      top: 0,
      // Sits on the icon's upper corner, not over its middle.
      insetInlineStart: '56%',
      minWidth: t.space[4],
      height: t.space[4],
      paddingInline: t.space[1],
      borderRadius: t.radius.pill,
      backgroundColor: t.color.summit,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { textStyle: 'count', color: t.color.onSummit },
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
    kind: { link: {}, search: {}, icon: {} },
  },
  media: {
    lg: {
      slots: {
        cell: { flexGrow: 0, flexBasis: 'auto' },
        root: { flexDirection: 'row', minHeight: t.layout.topbarHeight, paddingInline: t.space[3], gap: t.space[2] },
        iconBox: { display: 'none' },
        label: { textStyle: 'nav', color: t.color.inkMuted },
        marker: { top: 'auto', bottom: 0, insetInlineStart: t.space[3], insetInlineEnd: t.space[3], width: 'auto' },
      },
      variants: {
        // On desktop only the marker is purple. The label just goes from muted to ink.
        current: { true: { label: { color: t.color.ink } } },
        kind: {
          // The bell and the account: an icon each, after the search field.
          icon: {
            root: { paddingInline: t.space[2] },
            iconBox: { display: 'flex' },
            label: { display: 'none' },
            marker: { insetInlineStart: t.space[2], insetInlineEnd: t.space[2] },
          },
          search: {
            cell: { flexGrow: 1, flexBasis: 0, paddingInline: t.space[3] },
            root: {
              justifyContent: 'flex-start',
              minHeight: t.layout.controlCompact,
              maxWidth: t.layout.fieldMax,
              borderRadius: t.radius.md,
              backgroundColor: t.color.surfaceRaised,
            },
            iconBox: { display: 'flex' },
            icon: { width: t.layout.iconSm, height: t.layout.iconSm, color: t.color.inkMuted },
            label: { display: 'none' },
            hint: { display: 'flex' },
            marker: { display: 'none' },
          },
        },
      },
    },
  },
  states: { hovered: { label: { color: t.color.ink }, icon: { color: t.color.ink } } },
});
