import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Every screen sits in one centred column, never wider than content-max.
export const styles = defineStyles('Page', {
  slots: {
    root: { width: '100%', maxWidth: t.layout.contentMax, alignSelf: 'center', padding: t.space[4], gap: t.space[5] },
  },
  media: { lg: { slots: { root: { paddingInline: t.space[6], paddingBlock: t.space[6] } } } },
});
