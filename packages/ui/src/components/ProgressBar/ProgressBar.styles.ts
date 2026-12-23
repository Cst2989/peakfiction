import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('ProgressBar', {
  slots: {
    root: { height: t.layout.barHeight, borderRadius: t.radius.pill, backgroundColor: t.color.line, overflow: 'hidden', flexDirection: 'row' },
    fill: { height: t.layout.barHeight, borderRadius: t.radius.pill, backgroundColor: t.color.statusProgress },
  },
});
