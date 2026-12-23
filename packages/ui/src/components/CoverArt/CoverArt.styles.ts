import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Covers are always 2:3.
export const styles = defineStyles('CoverArt', {
  slots: {
    root: { alignSelf: 'flex-start', aspectRatio: 2 / 3, borderRadius: t.radius.sm, overflow: 'hidden', backgroundColor: t.color.surfaceRaised },
    // A real cover sits on a neutral box, whatever colour its stand-in would have been.
    photo: { alignSelf: 'flex-start', aspectRatio: 2 / 3, borderRadius: t.radius.sm, overflow: 'hidden', backgroundColor: t.color.surfaceRaised },
    dots: { color: t.color.lineStrong, opacity: 0.55 },
    ridge: { color: t.color.line },
  },
  variants: {
    // Six posters from the two brand colours and the dark of the page, so a list of
    // covers has colour without becoming a rainbow. The title picks one (see art.ts).
    tone: {
      dusk: { root: { backgroundColor: t.color.summit }, dots: { color: t.color.onSummit, opacity: 0.4 }, ridge: { color: t.color.onScreentone } },
      noon: { root: { backgroundColor: t.color.screentone }, dots: { color: t.color.onScreentone, opacity: 0.4 }, ridge: { color: t.color.summit } },
      night: { root: { backgroundColor: t.color.surfaceRaised }, dots: { color: t.color.lineStrong, opacity: 0.55 }, ridge: { color: t.color.summit } },
      ember: { root: { backgroundColor: t.color.surfaceRaised }, dots: { color: t.color.lineStrong, opacity: 0.55 }, ridge: { color: t.color.screentone } },
      summit: { root: { backgroundColor: t.color.summit }, dots: { color: t.color.onSummit, opacity: 0.4 }, ridge: { color: t.color.screentone } },
      gold: { root: { backgroundColor: t.color.screentone }, dots: { color: t.color.onScreentone, opacity: 0.4 }, ridge: { color: t.color.onScreentone } },
    },
    size: {
      xs: { root: { width: t.layout.coverWXs }, photo: { width: t.layout.coverWXs } },
      sm: { root: { width: t.layout.coverWSm }, photo: { width: t.layout.coverWSm } },
      feed: { root: { width: t.layout.coverWFeed }, photo: { width: t.layout.coverWFeed } },
      md: { root: { width: t.layout.coverWMd }, photo: { width: t.layout.coverWMd } },
      fill: { root: { width: '100%' }, photo: { width: '100%' } },
    },
  },
});
