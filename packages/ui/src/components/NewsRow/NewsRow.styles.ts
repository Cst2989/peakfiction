import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// One piece of news about a title the reader follows. The news leads, the title supports it.
export const styles = defineStyles('NewsRow', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    text: { flex: 1, gap: t.space[1] },
    headline: { textStyle: 'heading-sm', color: t.color.ink },
    title: { textStyle: 'body-sm', color: t.color.ink },
    detail: { textStyle: 'body-sm', color: t.color.inkMuted },
    dot: { width: t.space[2], height: t.space[2], borderRadius: t.radius.pill, backgroundColor: t.color.summit },
  },
  variants: { last: { true: { root: { borderBottomWidth: 0 } }, false: {} }, unread: { true: {}, false: { headline: { color: t.color.inkMuted } } } },
  states: { hovered: { headline: { color: t.color.summit } } },
});
