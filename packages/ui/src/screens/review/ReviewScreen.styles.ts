import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('ReviewScreen', {
  slots: {
    back: { flexDirection: 'row' },
    head: { flexDirection: 'row', gap: t.space[4], alignItems: 'flex-start' },
    names: { flex: 1, gap: t.space[2] },
    kicker: { flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    kickerText: { flex: 1, textStyle: 'body', color: t.color.inkMuted },
    who: { fontWeight: 800, color: t.color.ink },
    title: { textStyle: 'title', color: t.color.ink },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
    text: { textStyle: 'body', color: t.color.ink, maxWidth: t.layout.measure },
    note: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] },
  },
});
