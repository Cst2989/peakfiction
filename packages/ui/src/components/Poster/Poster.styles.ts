import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// A title shown cover-first, for grids where the art should do the talking.
export const styles = defineStyles('Poster', {
  slots: {
    // Three to a row on a phone, sized by the row, so no part of it is left empty. Fixed width from tablets up.
    item: { width: '30%' },
    root: { gap: t.space[2] },
    text: { gap: t.space[1] },
    title: { textStyle: 'heading-sm', color: t.color.ink },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
  states: { hovered: { title: { color: t.color.summit } } },
  media: { md: { slots: { item: { width: t.layout.coverWMd } } } },
});

export const gridStyles = defineStyles('PosterGrid', {
  slots: { root: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] } },
  media: { md: { slots: { root: { gap: t.space[4] } } } },
});
