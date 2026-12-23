import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Phones: cover and names on top, then your entry, then the facts.
// From 1024px: the facts move to a side column and the entry gets the reading column.
export const styles = defineStyles('TitleScreen', {
  slots: {
    back: { flexDirection: 'row' },
    head: { flexDirection: 'row', gap: t.space[4], alignItems: 'flex-start' },
    names: { flex: 1, gap: t.space[1] },
    title: { textStyle: 'title', color: t.color.ink },
    native: { textStyle: 'body', color: t.color.inkMuted },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
    columns: { gap: t.space[6] },
    main: { gap: t.space[5] },
    side: { gap: t.space[5] },
    group: { gap: t.space[2] },
    groupLabel: { textStyle: 'label', color: t.color.inkMuted },
    hint: { textStyle: 'body-sm', color: t.color.inkMuted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    saved: { textStyle: 'body-sm', color: t.color.inkMuted },
    error: { textStyle: 'body-sm', color: t.color.danger },
    facts: { gap: t.space[3] },
    fact: { gap: 0 },
    factLabel: { textStyle: 'label', color: t.color.inkMuted },
    factValue: { textStyle: 'body-sm', color: t.color.ink },
    credit: { textStyle: 'body-sm', color: t.color.inkMuted },
    note: { textStyle: 'body', color: t.color.inkMuted },
  },
  media: {
    lg: {
      slots: {
        columns: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7] },
        main: { flex: 1, maxWidth: t.layout.searchMax },
        side: { width: t.layout.railWidth },
      },
    },
  },
});
