import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// One title you are in the middle of: where you are, and one tap to move on.
export const styles = defineStyles('LibraryRow', {
  slots: {
    root: { flexDirection: 'row', gap: t.space[3], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    body: { flex: 1, gap: t.space[2] },
    text: { gap: t.space[1] },
    title: { textStyle: 'heading-sm', color: t.color.ink },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
    actions: { flexDirection: 'row' },
  },
  variants: { last: { true: { root: { borderBottomWidth: 0 } } } },
});
