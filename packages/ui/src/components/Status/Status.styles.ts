import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Each status differs by colour AND shape, and always comes with its word.
export const dotStyles = defineStyles('StatusDot', {
  slots: {
    root: { width: t.layout.dot, height: t.layout.dot, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center' },
    // onHold: two bars with a gap. dropped: a ring with a slash.
    part: { display: 'none' },
    slash: { display: 'none' },
  },
  variants: {
    status: {
      inProgress: { root: { backgroundColor: t.color.statusProgress } },
      planned: { root: { borderWidth: t.layout.borderRing, borderColor: t.color.statusPlanned } },
      completed: { root: { backgroundColor: t.color.statusCompleted } },
      onHold: {
        root: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'stretch', overflow: 'hidden' },
        part: { display: 'flex', width: '35%', backgroundColor: t.color.statusOnhold },
      },
      dropped: {
        root: { borderWidth: t.layout.borderRing, borderColor: t.color.statusDropped },
        slash: { display: 'flex', position: 'absolute', width: t.layout.dot, height: t.layout.borderRing, backgroundColor: t.color.statusDropped, transform: [{ rotate: '-45deg' }] },
      },
    },
  },
});

export const chipStyles = defineStyles('StatusChip', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: t.space[2] },
    label: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
  variants: {
    // plain: dot and word, for rows. outline: a bordered chip, for title pages.
    look: {
      plain: {},
      outline: {
        root: {
          minHeight: t.layout.chipHeight,
          paddingInlineStart: t.space[2],
          paddingInlineEnd: t.space[3],
          borderRadius: t.radius.pill,
          borderWidth: t.layout.borderControl,
          borderColor: t.color.lineStrong,
          backgroundColor: t.color.surface,
        },
        label: { textStyle: 'label', textTransform: 'uppercase', color: t.color.ink },
      },
    },
  },
});
