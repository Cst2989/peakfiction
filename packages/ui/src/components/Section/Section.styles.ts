import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Section names are small and muted on purpose: the titles inside are the loud thing.
export const styles = defineStyles('Section', {
  slots: {
    root: { gap: t.space[3] },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[3], minHeight: t.space[5] },
    name: { flexDirection: 'row', alignItems: 'center', gap: t.space[2], flexShrink: 1 },
    // The screentone yellow, as a small mark: it ties the sections together without shouting.
    mark: { width: t.space[3], height: t.layout.barHeight, borderRadius: t.radius.pill, backgroundColor: t.color.screentone },
    title: { textStyle: 'label', textTransform: 'uppercase', color: t.color.inkMuted, flexShrink: 1 },
    // Whatever goes in a section is kept apart: filters over a list, a list over a note.
    body: { gap: t.space[3] },
  },
});

export const linkStyles = defineStyles('SectionLink', {
  slots: {
    // Tall enough to hit with a thumb, though the words are small.
    root: { flexDirection: 'row', alignItems: 'center', minHeight: t.space[6], paddingInlineStart: t.space[3] },
    label: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
  states: { hovered: { label: { color: t.color.ink } } },
});
