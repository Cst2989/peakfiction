import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('PersonRow', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingBlock: t.space[3], borderBottomWidth: 1, borderColor: t.color.line },
    body: { flex: 1, gap: t.space[1] },
    name: { textStyle: 'heading-sm', color: t.color.ink },
    handle: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
  states: { hovered: { name: { color: t.color.summit } } },
});
