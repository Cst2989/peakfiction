import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Phones and tablets: one column, the picks first, then the lists.
// From 1024px: the picks take the room that is left, the lists sit in a rail on the right, as on Home.
export const styles = defineStyles('DiscoverScreen', {
  slots: {
    title: { textStyle: 'display-l', color: t.color.ink },
    columns: { gap: t.space[6] },
    main: { gap: t.space[6] },
    rail: { gap: t.space[6] },
    list: {},
    filters: { gap: t.space[3] },
    filterRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3] },
    note: { textStyle: 'body-sm', color: t.color.inkMuted, maxWidth: t.layout.measure },
    more: { flexDirection: 'row', paddingBlock: t.space[3] },
    // Room between the filters and what stands in for the list when it fails.
    failed: { paddingTop: t.space[4] },
  },
  media: {
    lg: {
      slots: {
        columns: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7] },
        main: { flex: 1 },
        rail: { width: t.layout.railWidth },
      },
    },
  },
});
