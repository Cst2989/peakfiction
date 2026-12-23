import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('Score', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'center', gap: t.space[2] },
    n: { textStyle: 'score-sm', color: t.color.summit },
    word: { textStyle: 'body-sm', color: t.color.inkMuted },
    // A 10 is the highest praise here, so its word is the one yellow badge on the page.
    peak: { textStyle: 'label', color: t.color.onScreentone, backgroundColor: t.color.screentone, borderRadius: t.radius.sm, paddingInline: t.space[2], paddingBlock: t.space[1] },
  },
});
