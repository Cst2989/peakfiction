import { t } from '@peakfiction/tokens';
import { defineStyles } from '../engine/defineStyles';

export const styles = defineStyles('GalleryScreen', {
  slots: {
    title: { textStyle: 'display-l', color: t.color.ink },
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    covers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: t.space[3] },
    narrow: { maxWidth: t.layout.measure },
  },
});
