import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('LibraryScreen', {
  slots: {
    head: { gap: t.space[1] },
    title: { textStyle: 'display-l', color: t.color.ink },
    summary: { textStyle: 'body-sm', color: t.color.inkMuted },
    list: { borderTopWidth: 1, borderColor: t.color.line },
    empty: { gap: t.space[1], paddingBlock: t.space[6], maxWidth: t.layout.measure },
    emptyTitle: { textStyle: 'heading', color: t.color.ink },
    emptyText: { textStyle: 'body', color: t.color.inkMuted },
    lists: { gap: t.space[4] },
    newList: { flexDirection: 'row', alignItems: 'center', gap: t.space[2], maxWidth: t.layout.measure },
    newListField: { flex: 1 },
    problem: { textStyle: 'body-sm', color: t.color.danger },
    more: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[3] },
    emptyActions: { flexDirection: 'row', marginTop: t.space[3] },
  },
});
