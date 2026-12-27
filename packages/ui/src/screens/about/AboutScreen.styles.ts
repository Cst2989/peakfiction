import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('AboutScreen', {
  slots: {
    column: { gap: t.space[6], width: '100%', maxWidth: t.layout.measure },
    title: { textStyle: 'display-l', color: t.color.ink },
    lead: { textStyle: 'body', color: t.color.ink },
    group: { gap: t.space[3] },
    text: { textStyle: 'body', color: t.color.inkMuted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
  },
});
