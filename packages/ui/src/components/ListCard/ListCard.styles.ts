import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// A list shown by a few of its covers, like a small shelf.
export const styles = defineStyles('ListCard', {
  slots: {
    root: { gap: t.space[3], padding: t.space[4], borderWidth: 1, borderColor: t.color.line, borderRadius: t.radius.md, backgroundColor: t.color.surface },
    shelf: { flexDirection: 'row', gap: t.space[2] },
    text: { gap: t.space[1] },
    name: { textStyle: 'heading', color: t.color.ink },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
  states: { hovered: { root: { borderColor: t.color.lineStrong }, name: { color: t.color.summit } } },
});

export const gridStyles = defineStyles('ListGrid', {
  slots: { root: { gap: t.space[3] } },
  media: { md: { slots: { root: { flexDirection: 'row', flexWrap: 'wrap' } } } },
});
