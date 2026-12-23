import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('ShareBar', {
  slots: {
    root: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] },
    note: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
});
