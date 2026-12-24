import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Someone did something with a title. Rows are split by a hairline, not boxed:
// the feed is one list, and boxes around every item would shout over the titles.
export const styles = defineStyles('FeedItem', {
  slots: {
    root: { gap: t.space[3], paddingBlock: t.space[4], borderBottomWidth: 1, borderColor: t.color.line },
    head: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    who: { flex: 1, textStyle: 'body', color: t.color.inkMuted },
    name: { fontWeight: 800, color: t.color.ink },
    when: { textStyle: 'body-sm', color: t.color.inkMuted },
    // Why this person is near the top: you follow them on Bluesky.
    following: { textStyle: 'label', color: t.color.summit },
    main: { flexDirection: 'row', gap: t.space[3] },
    // A list in the feed lines up with the covers above and below it.
    listed: {},
    body: { flex: 1, gap: t.space[2] },
    titles: { gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    native: { textStyle: 'body-sm', color: t.color.inkMuted },
    meta: { textStyle: 'body-sm', color: t.color.inkMuted },
    excerpt: { textStyle: 'body', color: t.color.ink },
    actions: { flexDirection: 'row', marginTop: t.space[1] },
  },
  variants: { last: { true: { root: { borderBottomWidth: 0 } } } },
  media: {
    // From tablets up the title block lines up under the name, clear of the avatar.
    md: { slots: { main: { paddingInlineStart: t.space[7] }, listed: { paddingInlineStart: t.space[7] } } },
  },
});
