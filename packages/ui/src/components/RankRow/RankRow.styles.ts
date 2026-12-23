import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('RankRow', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[2] },
    rank: { textStyle: 'count', color: t.color.inkMuted, width: t.space[4], textAlign: 'end' },
    body: { flex: 1, gap: t.space[1] },
    title: { textStyle: 'heading-sm', color: t.color.ink },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
});
