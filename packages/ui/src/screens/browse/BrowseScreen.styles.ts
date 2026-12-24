import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('BrowseScreen', {
  slots: {
    back: { flexDirection: 'row' },
    head: { gap: t.space[1] },
    kind: { textStyle: 'label', color: t.color.inkMuted },
    name: { textStyle: 'title', color: t.color.ink },
    summary: { textStyle: 'body-sm', color: t.color.inkMuted },
    body: { gap: t.space[5] },
    note: { textStyle: 'body', color: t.color.inkMuted },
    more: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
  },
});
