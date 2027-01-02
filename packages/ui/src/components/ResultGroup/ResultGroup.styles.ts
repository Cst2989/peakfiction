import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// One work, with each version of it (anime, manga, novel…) as its own line that
// can be added on its own.
export const styles = defineStyles('ResultGroup', {
  slots: {
    root: { flexDirection: 'row', gap: t.space[3], paddingBlock: t.space[4], borderBottomWidth: 1, borderColor: t.color.line },
    body: { flex: 1, gap: t.space[3] },
    titles: { gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    native: { textStyle: 'body-sm', color: t.color.inkMuted },
    entries: { gap: t.space[2] },
    more: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
});

export const entryStyles = defineStyles('ResultEntry', {
  slots: {
    root: { gap: t.space[2] },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    text: { flex: 1 },
    kind: { textStyle: 'heading-sm', color: t.color.ink },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
});
