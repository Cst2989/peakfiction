import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('Stepper', {
  slots: {
    root: { gap: t.space[2] },
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    // The same box as a text field, sized for a few digits.
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      width: t.layout.coverWFeed,
      minHeight: t.layout.controlCompact,
      paddingInline: t.space[3],
      borderRadius: t.radius.md,
      borderWidth: t.layout.borderControl,
      borderColor: t.color.lineStrong,
      backgroundColor: t.color.surfaceRaised,
    },
    input: { flex: 1, minWidth: 0, minHeight: t.layout.controlCompact, textStyle: 'heading', color: t.color.ink, textAlign: 'center' },
    value: { textStyle: 'body', color: t.color.inkMuted },
    note: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
});
