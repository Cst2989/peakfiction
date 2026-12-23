import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('DiscoverScreen', {
  slots: {
    title: { textStyle: 'display-l', color: t.color.ink },
    columns: { gap: t.space[6] },
    column: { flex: 1, gap: t.space[6] },
    list: {},
    note: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
  },
  media: { lg: { slots: { columns: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7] } } } },
});
