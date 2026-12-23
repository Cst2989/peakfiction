import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Phones: cover and names on top, then your entry, then the facts.
// From 1024px: the facts move to a side column and the entry gets the reading column.
export const styles = defineStyles('TitleScreen', {
  slots: {
    back: { flexDirection: 'row' },
    head: { flexDirection: 'row', gap: t.space[4], alignItems: 'flex-start' },
    names: { flex: 1, gap: t.space[1] },
    title: { textStyle: 'title', color: t.color.ink },
    native: { textStyle: 'body', color: t.color.inkMuted },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
    columns: { gap: t.space[6] },
    main: { gap: t.space[5] },
    side: { gap: t.space[5] },
    info: { gap: t.space[6] },
    group: { gap: t.space[2] },
    groupLabel: { textStyle: 'label', color: t.color.inkMuted },
    hint: { textStyle: 'body-sm', color: t.color.inkMuted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    saved: { textStyle: 'body-sm', color: t.color.inkMuted },
    error: { textStyle: 'body-sm', color: t.color.danger },
    facts: { gap: t.space[3] },
    fact: { gap: t.space[1], maxWidth: '100%' },
    factLabel: { textStyle: 'label', color: t.color.inkMuted },
    factValue: { textStyle: 'body-sm', color: t.color.ink },
    credit: { textStyle: 'body-sm', color: t.color.inkMuted },
    note: { textStyle: 'body', color: t.color.inkMuted },
    newList: { flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    newListField: { flex: 1 },
    rating: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] },
    average: { textStyle: 'heading', color: t.color.summit },
    averageBig: { textStyle: 'display-l', color: t.color.ink },
    ratingMeta: { flex: 1, textStyle: 'body-sm', color: t.color.inkMuted },
    community: { gap: t.space[6] },
    ratings: { gap: t.space[4] },
    ratingHead: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    faces: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[4] },
    reviews: {},
    elsewhere: { borderTopWidth: 1, borderColor: t.color.line },
    elsewhereRow: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[2], borderBottomWidth: 1, borderColor: t.color.line },
    elsewhereSite: { flex: 1, textStyle: 'body', color: t.color.ink },
    elsewhereScore: { textStyle: 'count', color: t.color.ink },
  },
  media: {
    lg: {
      slots: {
        // The cover and your own entry form a rail on the left; the title and what everyone thinks get the wide column.
        columns: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7] },
        title: { textStyle: 'display-l' },
        facts: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[5] },
        main: { width: t.layout.railWidth },
        info: { flex: 1 },
      },
    },
  },
});
