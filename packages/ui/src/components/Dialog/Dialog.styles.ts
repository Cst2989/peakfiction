import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// A small window over the page for one short job. On a phone it takes the width; on a wide screen it stays a readable column.
export const styles = defineStyles('Dialog', {
  slots: {
    scrim: { alignItems: 'center', justifyContent: 'center', padding: t.space[4], backgroundColor: t.color.scrim },
    panel: { width: '100%', maxWidth: t.layout.measure, gap: t.space[4], padding: t.space[5], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line, boxShadow: t.shadow.card },
    head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: t.space[3] },
    title: { textStyle: 'heading', color: t.color.ink, flex: 1 },
  },
});
