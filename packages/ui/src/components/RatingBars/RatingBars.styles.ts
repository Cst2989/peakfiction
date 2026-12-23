import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// How many people gave each score, 10 at the top.
export const styles = defineStyles('RatingBars', {
  slots: {
    root: { gap: t.space[2] },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    score: { textStyle: 'count', color: t.color.inkMuted, width: t.space[5], textAlign: 'end' },
    bar: { flex: 1 },
    count: { textStyle: 'body-sm', color: t.color.inkMuted, width: t.space[7], textAlign: 'end' },
  },
});
