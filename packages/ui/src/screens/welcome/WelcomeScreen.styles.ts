import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Phones: everything in one column, each picture under its words.
// From 1024px: words beside pictures, swapping sides from one part to the next.
export const styles = defineStyles('WelcomeScreen', {
  slots: {
    brand: { flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    mark: { width: t.layout.controlDense, height: t.layout.controlDense },
    brandText: { textStyle: 'wordmark', color: t.color.ink },
    hero: { gap: t.space[5] },
    lead: { gap: t.space[4] },
    title: { textStyle: 'display-l', color: t.color.ink },
    body: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    card: { gap: t.space[4], padding: t.space[5], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line, boxShadow: t.shadow.card },
    cardTitle: { textStyle: 'heading', color: t.color.ink },
    form: { gap: t.space[3] },
    small: { textStyle: 'body-sm', color: t.color.inkMuted },
    error: { textStyle: 'body-sm', color: t.color.danger },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    heroArt: { width: '100%' },
    // The parts under the hero sit further apart than the things inside one part.
    // The numbers under the hero: how big the catalog is and, once there are enough of them, how many people use it.
    stats: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[5], paddingBlock: t.space[5], borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.color.line },
    stat: { flexBasis: '40%', flexGrow: 1, gap: t.space[1] },
    statNumber: { textStyle: 'display-l', color: t.color.ink },
    statLabel: { textStyle: 'body-sm', color: t.color.inkMuted },
    parts: { gap: t.space[7], paddingTop: t.space[5] },
    // Each part carries its own air above and below, so the gap between two parts is three steps, not one.
    part: { gap: t.space[5], paddingBlock: t.space[5] },
    partText: { gap: t.space[4] },
    checks: { gap: t.space[3] },
    check: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3] },
    checkMark: { width: t.layout.iconSm, height: t.layout.iconSm, flexShrink: 0, color: t.color.summit },
    checkText: { textStyle: 'body', color: t.color.ink, flex: 1 },
    cta: { flexDirection: 'row', paddingTop: t.space[2] },
    partTitle: { textStyle: 'display-l', color: t.color.ink },
    partBody: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    partArt: { width: '100%' },
    more: { gap: t.space[5], paddingBlock: t.space[6], borderTopWidth: 1, borderColor: t.color.line },
    points: { gap: t.space[5] },
    point: { gap: t.space[2] },
    pointTitle: { textStyle: 'heading', color: t.color.ink },
    pointBody: { textStyle: 'body', color: t.color.inkMuted },
    close: { gap: t.space[5], padding: t.space[5], borderRadius: t.radius.lg, backgroundColor: t.color.surfaceRaised },
    closeText: { gap: t.space[3] },
    closeForm: { gap: t.space[3] },
    foot: { gap: t.space[3], paddingTop: t.space[5], borderTopWidth: 1, borderColor: t.color.line },
  },
  variants: {
    // Every other part puts its picture first on wide screens.
    flip: { true: {}, false: {} },
  },
  media: {
    lg: {
      slots: {
        brand: { display: 'none' },
        hero: { flexDirection: 'row', alignItems: 'center', gap: t.space[7], paddingBlock: t.space[5] },
        lead: { flex: 1, gap: t.space[5] },
        title: { textStyle: 'display-xl' },
        heroArt: { flex: 1, width: 'auto' },
        // Wide enough for every number on one line: each takes the room it needs, spread across the row.
        stats: { flexWrap: 'nowrap', justifyContent: 'space-between', gap: t.space[6], paddingBlock: t.space[6] },
        stat: { flexBasis: 'auto', flexGrow: 0 },
        statNumber: { textStyle: 'display-xl' },
        parts: { paddingTop: t.space[7] },
        part: { flexDirection: 'row', alignItems: 'center', gap: t.space[7], paddingBlock: t.space[7] },
        partText: { flex: 1, gap: t.space[5] },
        more: { paddingBlock: t.space[7] },
        partArt: { flex: 1, width: 'auto' },
        points: { flexDirection: 'row', gap: t.space[6] },
        point: { flex: 1 },
        close: { flexDirection: 'row', alignItems: 'center', gap: t.space[7], padding: t.space[7] },
        closeText: { flex: 1 },
        closeForm: { flex: 1, maxWidth: t.layout.measure },
      },
      variants: { flip: { true: { part: { flexDirection: 'row-reverse' } } } },
    },
  },
});

// A wall of covers seen at a slant, cut off by its frame on every side.
export const wallStyles = defineStyles('WelcomeWall', {
  slots: {
    root: { width: '100%', aspectRatio: 2, borderRadius: t.radius.lg, overflow: 'hidden', backgroundColor: t.color.surfaceRaised, position: 'relative' },
    sheet: { position: 'absolute', top: 0, bottom: 0, insetInlineStart: 0, insetInlineEnd: 0, flexDirection: 'row', gap: t.space[2], transform: [{ rotate: '-6deg' }, { scale: 1.25 }] },
    column: { flex: 1, gap: t.space[2] },
    tile: { flexShrink: 0 },
  },
  variants: {
    // Neighbouring columns start at different heights, so the covers do not line up in rows.
    start: { top: { column: { justifyContent: 'flex-start' } }, middle: { column: { justifyContent: 'center' } }, bottom: { column: { justifyContent: 'flex-end' } } },
    // The last column is only needed while the wall is a wide strip.
    extra: { true: {}, false: {} },
  },
  media: {
    lg: {
      slots: { root: { aspectRatio: 0.95 }, sheet: { gap: t.space[3] }, column: { gap: t.space[3] } },
      variants: { extra: { true: { column: { display: 'none' } } } },
    },
  },
});

// The pictures beside each part: small working pieces of the app on a tinted stage.
export const artStyles = defineStyles('WelcomeArt', {
  slots: {
    stage: { gap: t.space[4], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.color.surfaceRaised },
    window: { gap: t.space[3], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line, boxShadow: t.shadow.card },
    windowName: { textStyle: 'heading-sm', color: t.color.ink },
    list: {},

    recordHead: { gap: t.space[1] },
    recordKind: { textStyle: 'body-sm', color: t.color.inkFaint },
    fields: { gap: t.space[2] },
    field: { flexDirection: 'row', gap: t.space[3] },
    fieldName: { textStyle: 'body-sm', color: t.color.inkFaint, flexBasis: '30%' },
    fieldValue: { textStyle: 'body-sm', color: t.color.ink, flex: 1 },
    fieldChanged: { textStyle: 'body-sm', color: t.color.summit, fontWeight: 700, flex: 1 },
    saved: { textStyle: 'body-sm', color: t.color.statusCompleted },
    hint: { textStyle: 'body-sm', color: t.color.inkMuted },

    // The grid and the pick it leads to: stacked on phones, side by side when there is room.
    duo: { gap: t.space[4] },
    duoPart: {},
    grid: { gap: t.space[2] },
    gridRow: { flexDirection: 'row', gap: t.space[2] },
    cell: { flex: 1 },
    pick: { flexDirection: 'row', alignItems: 'center', gap: t.space[4] },
    pickText: { flex: 1, gap: t.space[1] },
    pickLabel: { textStyle: 'body-sm', color: t.color.summit, fontWeight: 700 },
    pickTitle: { textStyle: 'heading', color: t.color.ink },
    pickWhy: { textStyle: 'body-sm', color: t.color.inkMuted },

    source: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    sourceLast: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3], paddingTop: t.space[3] },
    sourceName: { textStyle: 'heading-sm', color: t.color.ink },
    sourceHow: { textStyle: 'body-sm', color: t.color.inkMuted },
    chat: { gap: t.space[3] },
    asked: { alignSelf: 'flex-end', maxWidth: '85%', padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.color.summit },
    askedText: { textStyle: 'body', color: t.color.onSummit },
    looked: { textStyle: 'body-sm', color: t.color.inkFaint },
    answer: { alignSelf: 'flex-start', maxWidth: '92%', gap: t.space[3], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    answerText: { textStyle: 'body', color: t.color.ink },
    suggestion: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    suggestionText: { flex: 1, gap: t.space[1] },
  },
  media: { lg: { slots: { stage: { padding: t.space[5] }, duo: { flexDirection: 'row', alignItems: 'center' }, duoPart: { flex: 1 } } } },
});
