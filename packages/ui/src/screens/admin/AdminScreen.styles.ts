import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// One column of sections. Tables share one grid: a name that takes the room, then numbers in equal columns.
export const styles = defineStyles('AdminScreen', {
  slots: {
    head: { gap: t.space[4] },
    title: { textStyle: 'display-l', color: t.color.ink },
    lead: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    sections: { gap: t.space[6] },
    note: { textStyle: 'body-sm', color: t.color.inkMuted, maxWidth: t.layout.measure },
    finding: { textStyle: 'heading', color: t.color.ink, maxWidth: t.layout.measure },

    // The goal: the one number the rest of the page explains.
    goal: { gap: t.space[4], padding: t.space[5], borderRadius: t.radius.lg, backgroundColor: t.color.surfaceRaised },
    goalHead: { gap: t.space[1] },
    goalNumber: { textStyle: 'display-xl', color: t.color.ink },
    goalLabel: { textStyle: 'body', color: t.color.inkMuted },
    goalFacts: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[4] },
    goalFact: { flexBasis: '40%', flexGrow: 1, gap: t.space[1] },
    factNumber: { textStyle: 'title', color: t.color.ink },
    factLabel: { textStyle: 'body-sm', color: t.color.inkMuted },
    later: { gap: t.space[2], paddingTop: t.space[4], borderTopWidth: 1, borderColor: t.color.line },

    tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] },
    tile: { flexBasis: '40%', flexGrow: 1, gap: t.space[1], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surfaceRaised },
    tileNumber: { textStyle: 'display-l', color: t.color.ink },
    tileLabel: { textStyle: 'heading-sm', color: t.color.ink },
    tileNote: { textStyle: 'body-sm', color: t.color.inkMuted },

    table: { borderRadius: t.radius.md, borderWidth: 1, borderColor: t.color.line, backgroundColor: t.color.surface },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingBlock: t.space[3], paddingInline: t.space[4], borderTopWidth: 1, borderColor: t.color.line },
    headRow: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space[2], paddingBlock: t.space[3], paddingInline: t.space[4] },
    name: { flex: 1, minWidth: 0, gap: t.space[2] },
    nameText: { textStyle: 'heading-sm', color: t.color.ink },
    nameNote: { textStyle: 'body-sm', color: t.color.inkMuted },
    kind: { flex: 1, minWidth: 0, textStyle: 'body-sm', color: t.color.inkMuted, paddingInlineStart: t.space[4] },
    colName: { flex: 1, minWidth: 0, textStyle: 'body-sm', color: t.color.inkFaint },
    col: { textStyle: 'body-sm', color: t.color.inkFaint, textAlign: 'end' },
    strong: { textStyle: 'heading-sm', color: t.color.ink, textAlign: 'end' },
    plain: { textStyle: 'body-sm', color: t.color.inkMuted, textAlign: 'end' },
    faint: { textStyle: 'body-sm', color: t.color.inkFaint, textAlign: 'end' },
    good: { textStyle: 'heading-sm', color: t.color.statusCompleted, textAlign: 'end' },
    bad: { textStyle: 'heading-sm', color: t.color.danger, textAlign: 'end' },
  },
  variants: {
    // How wide a number column is, by how many of them the table has.
    cols: {
      three: { col: { flexBasis: '20%' }, strong: { flexBasis: '20%' }, plain: { flexBasis: '20%' }, faint: { flexBasis: '20%' }, good: { flexBasis: '20%' }, bad: { flexBasis: '20%' } },
      four: { col: { flexBasis: '15%' }, strong: { flexBasis: '15%' }, plain: { flexBasis: '15%' }, faint: { flexBasis: '15%' }, good: { flexBasis: '15%' }, bad: { flexBasis: '15%' } },
      seven: { col: { flexBasis: '9%' }, strong: { flexBasis: '9%' }, plain: { flexBasis: '9%' }, faint: { flexBasis: '9%' }, good: { flexBasis: '9%' }, bad: { flexBasis: '9%' } },
    },
  },
  media: {
    md: {
      slots: {
        tile: { flexBasis: '20%' },
        goalFact: { flexBasis: '20%' },
      },
    },
  },
});
