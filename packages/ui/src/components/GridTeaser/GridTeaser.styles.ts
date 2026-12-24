import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// The prompt to build a 3x3: nine squares that say what it is before the words do.
// It wraps, so in a narrow rail the button drops under the text.
export const styles = defineStyles('GridTeaser', {
  slots: {
    root: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[4], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    lead: { flexDirection: 'row', alignItems: 'center', gap: t.space[4], flexGrow: 1 },
    grid: { gap: t.space[1] },
    row: { flexDirection: 'row', gap: t.space[1] },
    cell: { width: t.space[4], height: t.space[5], borderRadius: t.radius.sm, backgroundColor: t.color.surfaceRaised },
    cellOn: { width: t.space[4], height: t.space[5], borderRadius: t.radius.sm, backgroundColor: t.color.summit },
    text: { flex: 1, gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    body: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
});
