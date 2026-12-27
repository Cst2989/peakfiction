import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Phones: the pitch, the sign-in card, then the reasons in one column.
// From 1024px: the pitch beside the sign-in card, and the reasons two to a row.
export const styles = defineStyles('WelcomeScreen', {
  slots: {
    brand: { flexDirection: 'row' },
    brandText: { textStyle: 'wordmark', color: t.color.ink },
    hero: { gap: t.space[5] },
    lead: { gap: t.space[4] },
    title: { textStyle: 'display-l', color: t.color.ink },
    body: { textStyle: 'body', color: t.color.inkMuted, maxWidth: t.layout.measure },
    card: { gap: t.space[4], padding: t.space[5], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    cardTitle: { textStyle: 'heading', color: t.color.ink },
    form: { gap: t.space[3] },
    small: { textStyle: 'body-sm', color: t.color.inkMuted },
    error: { textStyle: 'body-sm', color: t.color.danger },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
    reasons: { gap: t.space[5], paddingTop: t.space[6], borderTopWidth: 1, borderColor: t.color.line },
    reasonsTitle: { textStyle: 'display-l', color: t.color.ink },
    points: { gap: t.space[5] },
    point: { gap: t.space[2] },
    pointTitle: { textStyle: 'heading', color: t.color.ink },
    pointBody: { textStyle: 'body', color: t.color.inkMuted },
    foot: { gap: t.space[3], paddingTop: t.space[5], borderTopWidth: 1, borderColor: t.color.line },
  },
  media: {
    lg: {
      slots: {
        brand: { display: 'none' },
        hero: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space[7], paddingBlock: t.space[6] },
        lead: { flex: 1, gap: t.space[5] },
        title: { textStyle: 'display-xl' },
        card: { flex: 1, maxWidth: t.layout.measure },
        points: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[6] },
        point: { flexBasis: '40%', flexGrow: 1 },
      },
    },
  },
});
