import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// A small label for one of several values, such as a genre. Not pressable, so it is quieter than a Choice.
export const styles = defineStyles('Tag', {
  slots: {
    root: { paddingInline: t.space[3], paddingBlock: t.space[1], borderRadius: t.radius.pill, backgroundColor: t.color.surfaceRaised, borderWidth: 1, borderColor: t.color.surfaceRaised },
    label: { textStyle: 'body-sm', color: t.color.ink },
  },
  // Only a tag that is a link reacts to the pointer.
  states: { hovered: { root: { borderColor: t.color.inkMuted } } },
  variants: { tone: { accent: { root: { backgroundColor: t.color.surface, borderColor: t.color.summit }, label: { color: t.color.summit } }, plain: {} } },
});

export const groupStyles = defineStyles('TagGroup', {
  slots: { root: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] } },
});
