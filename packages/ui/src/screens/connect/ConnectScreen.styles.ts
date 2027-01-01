import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('ConnectScreen', {
  slots: {
    root: { gap: t.space[5], width: '100%', maxWidth: t.layout.measure },
    head: { gap: t.space[2] },
    title: { textStyle: 'display-l', color: t.color.ink },
    text: { textStyle: 'body', color: t.color.inkMuted },
    // Where the request really comes from: the one line on the page an impostor cannot choose.
    origin: { textStyle: 'heading-sm', color: t.color.ink },
    strong: { textStyle: 'heading-sm', color: t.color.ink },
    small: { textStyle: 'body-sm', color: t.color.inkMuted },
    error: { textStyle: 'body-sm', color: t.color.danger },
    card: { gap: t.space[4], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    group: { gap: t.space[2] },
    // One thing the assistant may or may not do: a mark, then the words.
    point: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[2] },
    pointText: { textStyle: 'body', color: t.color.ink, flex: 1 },
    pointMuted: { textStyle: 'body', color: t.color.inkMuted, flex: 1 },
    yes: { width: t.layout.iconSm, height: t.layout.iconSm, flexShrink: 0, color: t.color.summit },
    no: { width: t.layout.iconSm, height: t.layout.iconSm, flexShrink: 0, color: t.color.inkMuted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    form: { gap: t.space[3] },
  },
});
