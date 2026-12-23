import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('MoreScreen', {
  slots: {
    column: { gap: t.space[6], width: '100%', maxWidth: t.layout.measure },
    title: { textStyle: 'display-l', color: t.color.ink },
    group: { gap: t.space[3] },
    text: { textStyle: 'body', color: t.color.inkMuted },
    strong: { textStyle: 'heading', color: t.color.ink },
    small: { textStyle: 'body-sm', color: t.color.inkMuted },
    error: { textStyle: 'body-sm', color: t.color.danger },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    source: { gap: t.space[1], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    sources: { borderTopWidth: 1, borderColor: t.color.line },
  },
});
