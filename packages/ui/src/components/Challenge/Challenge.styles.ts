import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// The yearly challenge. It is the one raised panel on Discover, so it reads as the main thing there.
export const styles = defineStyles('Challenge', {
  slots: {
    root: { gap: t.space[5], padding: t.space[5], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    head: { gap: t.space[1] },
    title: { textStyle: 'title', color: t.color.ink },
    lede: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    meters: { gap: t.space[4] },
    form: { gap: t.space[3] },
    fields: { flexDirection: 'row', gap: t.space[3] },
    field: { flex: 1, gap: t.space[1] },
    fieldLabel: { textStyle: 'label', color: t.color.inkMuted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] },
    hint: { textStyle: 'body-sm', color: t.color.inkMuted },
    summary: { gap: t.space[3] },
    error: { textStyle: 'body-sm', color: t.color.danger },
    peopleHead: { textStyle: 'label', color: t.color.inkMuted, marginBottom: t.space[2] },
    people: {},
    person: { gap: t.space[2], paddingBlock: t.space[3], borderTopWidth: 1, borderColor: t.color.line },
    who: { flexDirection: 'row', alignItems: 'center', gap: t.space[3] },
    name: { flex: 1, textStyle: 'heading-sm', color: t.color.ink },
  },
  // In a rail there is no room for two meters side by side, so everything stacks.
  variants: { narrow: { true: { root: { gap: t.space[4], padding: t.space[4] }, actions: { flexDirection: 'column', alignItems: 'flex-start' }, fields: { flexDirection: 'column' } }, false: {} } },
  media: {
    lg: {
      slots: { meters: { flexDirection: 'row', gap: t.space[6] }, form: { maxWidth: t.layout.searchMax } },
      variants: { narrow: { true: { meters: { flexDirection: 'column', gap: t.space[4] } } } },
    },
  },
  states: { hovered: { name: { color: t.color.summit } } },
});

export const meterStyles = defineStyles('ChallengeMeter', {
  slots: {
    root: { flex: 1, gap: t.space[2] },
    line: { flexDirection: 'row', alignItems: 'baseline', gap: t.space[2] },
    done: { textStyle: 'display-l', color: t.color.ink },
    of: { flex: 1, textStyle: 'body', color: t.color.inkMuted },
    note: { textStyle: 'body-sm', color: t.color.inkMuted },
  },
  variants: { small: { true: { done: { textStyle: 'heading', color: t.color.ink } } }, reached: { true: { done: { color: t.color.summit } } } },
});
