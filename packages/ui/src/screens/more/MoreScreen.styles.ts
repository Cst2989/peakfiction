import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

const card = { padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line } as const;

export const styles = defineStyles('MoreScreen', {
  slots: {
    title: { textStyle: 'display-l', color: t.color.ink },
    // One column on a phone. From desktop width: the things you do, and beside them the things you set once.
    columns: { gap: t.space[6], width: '100%' },
    main: { gap: t.space[6], minWidth: 0 },
    aside: { gap: t.space[6] },
    group: { gap: t.space[3] },
    text: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    strong: { textStyle: 'heading', color: t.color.ink },
    small: { textStyle: 'body-sm', color: t.color.inkMuted },
    error: { textStyle: 'body-sm', color: t.color.danger },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    card: { ...card, gap: t.space[4] },
    cardText: { gap: t.space[2] },
    records: { borderTopWidth: 1, borderColor: t.color.line },
    record: { gap: t.space[2], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    profile: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    who: { flex: 1, minWidth: 0, gap: t.space[1] },
    // The slower way in, kept under the quick one and set apart from it.
    manual: { gap: t.space[3], paddingTop: t.space[4], borderTopWidth: 1, borderColor: t.color.line },
    addressRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3] },
    address: { textStyle: 'body-sm', color: t.color.ink, flexShrink: 1 },
    // The places a list can come from, side by side where there is room.
    grid: { gap: t.space[3] },
    tile: { ...card, gap: t.space[3] },
    // Takes the spare height, so the buttons of two tiles in a row line up.
    tileNote: { textStyle: 'body-sm', color: t.color.inkMuted, flexGrow: 1 },
    source: { gap: t.space[1], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    sources: { borderTopWidth: 1, borderColor: t.color.line },
  },
  media: {
    lg: {
      slots: {
        columns: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7] },
        main: { flex: 1 },
        aside: { width: t.layout.railWidth },
        grid: { flexDirection: 'row', flexWrap: 'wrap' },
        tile: { flexBasis: '45%', flexGrow: 1 },
      },
    },
  },
});
