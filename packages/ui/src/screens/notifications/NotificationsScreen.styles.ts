import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('NotificationsScreen', {
  slots: {
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3], flexWrap: 'wrap', maxWidth: t.layout.measure, width: '100%' },
    title: { textStyle: 'display-l', color: t.color.ink },
    body: { maxWidth: t.layout.measure, width: '100%' },
    list: { borderTopWidth: 1, borderColor: t.color.line },
    note: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    more: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[3] },
  },
});
