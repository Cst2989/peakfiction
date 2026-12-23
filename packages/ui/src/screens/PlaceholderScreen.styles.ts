import { t } from '@peakfiction/tokens';
import { defineStyles } from '../engine/defineStyles';

export const styles = defineStyles('PlaceholderScreen', {
  slots: {
    root: { gap: t.space[2], maxWidth: t.layout.measure },
    title: { textStyle: 'display-l', color: t.color.ink },
    blurb: { textStyle: 'body', color: t.color.inkMuted },
    actions: { flexDirection: 'row', marginTop: t.space[3] },
  },
});
