import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('ReviewItem', {
  slots: {
    root: { gap: t.space[3], paddingBlock: t.space[4], borderBottomWidth: 1, borderColor: t.color.line },
    head: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    names: { flex: 1, gap: 0 },
    name: { textStyle: 'heading-sm', color: t.color.ink },
    when: { textStyle: 'body-sm', color: t.color.inkMuted },
    text: { textStyle: 'body', color: t.color.ink, maxWidth: t.layout.measure },
    more: { flexDirection: 'row' },
  },
  variants: { last: { true: { root: { borderBottomWidth: 0 } } } },
  states: { hovered: { name: { color: t.color.summit } } },
});
