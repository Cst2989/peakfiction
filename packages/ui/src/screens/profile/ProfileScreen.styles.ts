import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('ProfileScreen', {
  slots: {
    back: { flexDirection: 'row' },
    head: { flexDirection: 'row', alignItems: 'center', gap: t.space[4] },
    names: { flex: 1, gap: t.space[1] },
    name: { textStyle: 'display-l', color: t.color.ink },
    handle: { textStyle: 'body', color: t.color.inkMuted },
    summary: { textStyle: 'body-sm', color: t.color.inkMuted },
    list: { borderTopWidth: 1, borderColor: t.color.line },
    note: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    actions: { flexDirection: 'row' },
  },
});
