import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('ListScreen', {
  slots: {
    back: { flexDirection: 'row' },
    head: { gap: t.space[2], maxWidth: t.layout.measure },
    name: { textStyle: 'display-l', color: t.color.ink },
    by: { flexDirection: 'row' },
    byText: { textStyle: 'body', color: t.color.inkMuted },
    byName: { fontWeight: 800, color: t.color.ink },
    description: { textStyle: 'body', color: t.color.ink },
    summary: { textStyle: 'body-sm', color: t.color.inkMuted },
    note: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    error: { textStyle: 'body-sm', color: t.color.danger },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] },
    form: { gap: t.space[3], maxWidth: t.layout.measure },
    rows: { borderTopWidth: 1, borderColor: t.color.line },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[2], borderBottomWidth: 1, borderColor: t.color.line },
    rowText: { flex: 1, gap: 0 },
    rowTitle: { textStyle: 'heading-sm', color: t.color.ink },
    rowMeta: { textStyle: 'body-sm', color: t.color.inkMuted },
    onList: { textStyle: 'body-sm', color: t.color.inkMuted },
    label: { textStyle: 'label', color: t.color.inkMuted },
    visibility: { gap: t.space[2] },
    // The owner's add tools sit under the list, set apart from it.
    adding: { gap: t.space[6], paddingTop: t.space[5], borderTopWidth: 1, borderColor: t.color.line, maxWidth: t.layout.searchMax },
    search: { maxWidth: t.layout.fieldMax },
    addBody: { gap: t.space[3] },
  },
});
