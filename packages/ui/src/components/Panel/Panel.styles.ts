import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// The one boxed thing on a page: a prompt to do something.
export const styles = defineStyles('Panel', {
  slots: {
    root: { gap: t.space[3], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    text: { gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    body: { textStyle: 'body-sm', color: t.color.inkMuted },
    actions: { flexDirection: 'row' },
  },
});
