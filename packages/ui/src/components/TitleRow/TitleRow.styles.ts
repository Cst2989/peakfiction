import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// A title in the library. On phones the status sits under the title; from 768px
// status and date get their own columns, so a long list reads like a table.
export const styles = defineStyles('TitleRow', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    body: { flex: 1, gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    native: { textStyle: 'body-sm', color: t.color.inkMuted },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
    inline: { marginTop: t.space[1] },
    colStatus: { display: 'none', width: t.layout.colStatus },
    colDate: { display: 'none', width: t.layout.colDate },
    date: { textStyle: 'body-sm', color: t.color.inkMuted },
    aside: { alignItems: 'flex-end', minWidth: t.space[6] },
  },
  media: {
    md: { slots: { inline: { display: 'none' }, colStatus: { display: 'flex' }, colDate: { display: 'flex' }, root: { gap: t.space[4] } } },
  },
});
