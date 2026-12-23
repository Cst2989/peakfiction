import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// What a list shows before it has anything in it: a small fan of covers in the
// brand colours, one sentence on what belongs here, and the way to start.
export const styles = defineStyles('EmptyState', {
  slots: {
    root: { gap: t.space[4], padding: t.space[5], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    fan: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: t.space[2], paddingInlineStart: t.space[2] },
    left: { transform: [{ rotate: '-8deg' }] },
    middle: { marginInlineStart: t.space[2], zIndex: 1 },
    right: { marginInlineStart: t.space[2], transform: [{ rotate: '8deg' }] },
    text: { gap: t.space[1], maxWidth: t.layout.measure },
    title: { textStyle: 'heading', color: t.color.ink },
    body: { textStyle: 'body-sm', color: t.color.inkMuted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
  },
});
