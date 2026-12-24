import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('ShareBar', {
  slots: {
    root: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    note: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
});

// A band of its own between two rules: the words on one side, the buttons on the other.
export const panelStyles = defineStyles('SharePanel', {
  slots: {
    root: { gap: t.space[4], paddingBlock: t.space[5], borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.color.line },
    text: { gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    body: { textStyle: 'body', color: t.color.inkMuted },
  },
  media: { lg: { slots: { root: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[6] }, text: { flex: 1 } } } },
});
