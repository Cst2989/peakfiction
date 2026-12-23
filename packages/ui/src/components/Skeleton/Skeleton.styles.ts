import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Grey shapes standing where content is about to appear, sized like the real
// rows so the page does not jump when the content arrives.
export const styles = defineStyles('Skeleton', {
  slots: {
    root: {},
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[2] },
    feedItem: { gap: t.space[3], paddingBlock: t.space[4], borderBottomWidth: 1, borderColor: t.color.line },
    head: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    main: { flexDirection: 'row', gap: t.space[3] },
    titleHead: { flexDirection: 'row', gap: t.space[4], alignItems: 'flex-start' },
    lines: { flex: 1, gap: t.space[2] },
    avatar: { width: t.layout.avatarMd, height: t.layout.avatarMd, borderRadius: t.radius.pill, backgroundColor: t.color.surfaceRaised },
    cover: { aspectRatio: 2 / 3, borderRadius: t.radius.sm, backgroundColor: t.color.surfaceRaised },
    line: { height: t.space[3], borderRadius: t.radius.sm, backgroundColor: t.color.surfaceRaised },
  },
  variants: {
    cover: {
      xs: { cover: { width: t.layout.coverWXs } },
      sm: { cover: { width: t.layout.coverWSm } },
      feed: { cover: { width: t.layout.coverWFeed } },
      md: { cover: { width: t.layout.coverWMd } },
    },
  },
});

export const lineStyles = defineStyles('SkeletonLine', {
  slots: { root: { height: t.space[3], borderRadius: t.radius.sm, backgroundColor: t.color.surfaceRaised, width: '100%' } },
  variants: {
    width: { full: { root: { width: '100%' } }, long: { root: { width: '70%' } }, mid: { root: { width: '45%' } }, short: { root: { width: '25%' } } },
    tall: { true: { root: { height: t.space[4] } } },
  },
});
