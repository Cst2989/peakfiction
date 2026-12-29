import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// One column of sections. Every table shares the same grid: a name that takes the room, then three numbers.
export const styles = defineStyles('AdminScreen', {
  slots: {
    head: { gap: t.space[4] },
    title: { textStyle: 'display-l', color: t.color.ink },
    lead: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    sections: { gap: t.space[6] },

    tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] },
    tile: { flexBasis: '30%', flexGrow: 1, gap: t.space[1], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surfaceRaised },
    tileNumber: { textStyle: 'display-l', color: t.color.ink },
    tileLabel: { textStyle: 'body-sm', color: t.color.inkMuted },

    table: { borderRadius: t.radius.md, borderWidth: 1, borderColor: t.color.line, backgroundColor: t.color.surface },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[3], paddingInline: t.space[4], borderTopWidth: 1, borderColor: t.color.line },
    headRow: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[3], paddingInline: t.space[4] },
    name: { flex: 1, minWidth: 0, textStyle: 'heading-sm', color: t.color.ink },
    kind: { flex: 1, minWidth: 0, textStyle: 'body-sm', color: t.color.inkMuted, paddingInlineStart: t.space[4] },
    colName: { flex: 1, minWidth: 0, textStyle: 'body-sm', color: t.color.inkFaint },
    col: { flexBasis: '18%', textStyle: 'body-sm', color: t.color.inkFaint, textAlign: 'end' },
    number: { flexBasis: '18%', textStyle: 'heading-sm', color: t.color.ink, textAlign: 'end' },
    quiet: { flexBasis: '18%', textStyle: 'body-sm', color: t.color.inkMuted, textAlign: 'end' },
    note: { textStyle: 'body-sm', color: t.color.inkMuted, maxWidth: t.layout.measure },
  },
  media: {
    lg: {
      slots: {
        tile: { flexBasis: '15%' },
        col: { flexBasis: '14%' },
        number: { flexBasis: '14%' },
        quiet: { flexBasis: '14%' },
      },
    },
  },
});
