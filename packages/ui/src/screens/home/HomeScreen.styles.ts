import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Phones and tablets: one column, your own progress first, then the feed, then the season.
// From 1024px: three columns. Your progress on the left, the feed in the middle with
// the space that is left, the season and the top lists on the right.
export const styles = defineStyles('HomeScreen', {
  slots: {
    brand: { flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    mark: { width: t.layout.controlDense, height: t.layout.controlDense },
    brandText: { textStyle: 'wordmark', color: t.color.ink },
    columns: { gap: t.space[6] },
    rail: { gap: t.space[6] },
    more: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[3] },
    main: { gap: t.space[6] },
    list: {},
    feedPicks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3] },
    note: { textStyle: 'body-sm', color: t.color.inkMuted },
    // Feed rows bring their own space above. What stands in for them needs the same, or it touches the filters.
    empty: { paddingTop: t.space[4] },
    starter: { gap: t.space[3], padding: t.space[5], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    starterTitle: { textStyle: 'heading', color: t.color.ink },
    starterActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
  },
  media: {
    lg: {
      slots: {
        brand: { display: 'none' },
        columns: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7] },
        rail: { width: t.layout.railWidth },
        main: { flex: 1 },
      },
    },
  },
});
