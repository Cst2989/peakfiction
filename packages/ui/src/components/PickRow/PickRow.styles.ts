import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// A recommended title: the cover, what it is, and why it is suggested.
// Spacing follows the ladder: 4 inside the name block, 8 between blocks, 16 between rows.
export const styles = defineStyles('PickRow', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[4], paddingBlock: t.space[4], borderBottomWidth: 1, borderColor: t.color.line },
    body: { flex: 1, gap: t.space[2] },
    name: { gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
    reason: { textStyle: 'body-sm', color: t.color.ink },
    about: { textStyle: 'body-sm', color: t.color.ink, maxWidth: t.layout.measure },
  },
  variants: { last: { true: { root: { borderBottomWidth: 0 } }, false: {} } },
  states: { hovered: { title: { color: t.color.summit } } },
});
