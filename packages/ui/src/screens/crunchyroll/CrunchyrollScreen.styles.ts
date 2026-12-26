import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('CrunchyrollScreen', {
  slots: {
    back: { flexDirection: 'row' },
    head: { gap: t.space[1] },
    title: { textStyle: 'display-l', color: t.color.ink },
    lead: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    main: { gap: t.space[5], maxWidth: t.layout.searchMax },
    steps: { gap: t.space[3], padding: t.space[5], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    step: { flexDirection: 'row', gap: t.space[3], alignItems: 'flex-start' },
    stepMark: { textStyle: 'count', color: t.color.summit, width: t.space[5] },
    stepText: { textStyle: 'body', color: t.color.ink, flex: 1 },
    saving: { gap: t.space[3], padding: t.space[5], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    note: { textStyle: 'body-sm', color: t.color.inkMuted, maxWidth: t.layout.measure },
    strong: { textStyle: 'heading', color: t.color.ink },
    error: { textStyle: 'body-sm', color: t.color.danger },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    list: {},
    // The card with the description hangs from the row, so the row is what it is placed against.
    row: { position: 'relative', flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    rowBody: { flex: 1, gap: t.space[2] },
    rowName: { gap: t.space[1] },
    rowTitle: { textStyle: 'heading-sm', color: t.color.ink },
    rowMeta: { textStyle: 'body-sm', color: t.color.inkMuted },
    rowMark: { textStyle: 'label', color: t.color.inkMuted },
    rowSide: { alignItems: 'flex-end', gap: t.space[2] },
    about: { position: 'absolute', top: '100%', insetInlineStart: 0, zIndex: 5, width: '100%', maxWidth: t.layout.measure, gap: t.space[2], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surfaceRaised, borderWidth: 1, borderColor: t.color.lineStrong, boxShadow: t.shadow.sheet },
    aboutTitle: { textStyle: 'heading-sm', color: t.color.ink },
    aboutText: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
  states: { hovered: { rowTitle: { color: t.color.summit } } },
  // On a wide screen the card sits beside the list, so it never covers the next row's scores.
  media: { lg: { slots: { about: { top: 0, insetInlineStart: '100%', marginInlineStart: t.space[4], width: t.layout.railWidth } } } },
});
