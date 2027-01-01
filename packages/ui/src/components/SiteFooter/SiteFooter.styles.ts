import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('SiteFooter', {
  slots: {
    root: { gap: t.space[3], paddingTop: t.space[5], borderTopWidth: 1, borderColor: t.color.line },
    links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] },
    text: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
});
