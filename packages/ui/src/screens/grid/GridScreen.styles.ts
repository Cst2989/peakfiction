import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// "My 3x3": nine covers in a square, a list to fill them from, and the one title that comes back.
// Phones: the board, then the answer, then the list. From 1024px the list sits beside the board.
export const styles = defineStyles('GridScreen', {
  slots: {
    back: { flexDirection: 'row' },
    head: { gap: t.space[1] },
    title: { textStyle: 'display-l', color: t.color.ink },
    lead: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    columns: { gap: t.space[6] },
    main: { gap: t.space[5], width: '100%', maxWidth: t.layout.fieldMax },
    side: { gap: t.space[3] },
    board: { gap: t.space[2] },
    row: { flexDirection: 'row', gap: t.space[2] },
    cell: { flexGrow: 1, flexBasis: 0, gap: t.space[1] },
    // An empty square keeps the shape of a cover, so the board does not jump as it fills.
    empty: { width: '100%', aspectRatio: 2 / 3, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.sm, borderWidth: 1, borderColor: t.color.lineStrong, backgroundColor: t.color.surface },
    emptyMark: { textStyle: 'count', color: t.color.inkFaint },
    cellName: { textStyle: 'body-sm', color: t.color.ink },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    count: { textStyle: 'body-sm', color: t.color.inkMuted },
    note: { textStyle: 'body-sm', color: t.color.inkMuted, maxWidth: t.layout.measure },
    answer: { gap: t.space[2], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.summit },
    answerLabel: { textStyle: 'label', color: t.color.summit },
    // What to do about the pick: one row that wraps on a phone.
    pickActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3], paddingTop: t.space[2] },
    done: { textStyle: 'body-sm', color: t.color.inkMuted },
    group: { gap: t.space[2] },
    groupLabel: { textStyle: 'label', color: t.color.inkMuted },
    hint: { textStyle: 'body-sm', color: t.color.inkMuted },
    error: { textStyle: 'body-sm', color: t.color.danger },
    list: {},
    // The search, its filters and the list under them, evenly apart.
    finder: { gap: t.space[3] },
    option: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[2], paddingInline: t.space[2], borderRadius: t.radius.sm },
    optionBody: { flex: 1, gap: t.space[1] },
    optionTitle: { textStyle: 'heading-sm', color: t.color.ink },
    optionMeta: { textStyle: 'body-sm', color: t.color.inkMuted },
    optionMark: { textStyle: 'label', color: t.color.summit },
  },
  variants: { picked: { true: { option: { backgroundColor: t.color.surfaceRaised } }, false: {} } },
  states: { hovered: { option: { backgroundColor: t.color.surface }, cellName: { color: t.color.summit } } },
  media: {
    lg: {
      slots: {
        columns: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7] },
        side: { flex: 1, maxWidth: t.layout.fieldMax },
      },
    },
  },
});
