import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// The prompt to build a 3x3: nine squares that say what it is before the words do.
// Wide: squares, words and the button on one line. Stacked, for a rail: the button under the words.
// The words always take the room that is left and wrap inside it, so they can never leave the box.
export const styles = defineStyles('GridTeaser', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'center', gap: t.space[4], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    lead: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.space[4] },
    grid: { gap: t.space[1] },
    row: { flexDirection: 'row', gap: t.space[1] },
    cell: { width: t.space[4], height: t.space[5], borderRadius: t.radius.sm, backgroundColor: t.color.surfaceRaised },
    cellOn: { width: t.space[4], height: t.space[5], borderRadius: t.radius.sm, backgroundColor: t.color.summit },
    text: { flex: 1, gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    body: { textStyle: 'body-sm', color: t.color.inkMuted },
    action: { flexDirection: 'row' },
  },
  variants: {
    stacked: {
      true: { root: { flexDirection: 'column', alignItems: 'stretch', gap: t.space[3] }, lead: { flex: 0, flexBasis: 'auto' }, action: { flexDirection: 'column' } },
      false: {},
    },
  },
});
