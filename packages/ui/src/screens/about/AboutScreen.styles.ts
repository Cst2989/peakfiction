import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Phones: one column. From 1024px: each section's name sits in a rail on the left with its text beside it.
export const styles = defineStyles('AboutScreen', {
  slots: {
    head: { gap: t.space[4], maxWidth: t.layout.measure },
    title: { textStyle: 'display-l', color: t.color.ink },
    lead: { textStyle: 'body', color: t.color.ink },
    facts: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3] },
    fact: { flexBasis: '40%', flexGrow: 1, gap: t.space[1], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surfaceRaised },
    factTitle: { textStyle: 'heading', color: t.color.ink },
    factBody: { textStyle: 'body-sm', color: t.color.inkMuted },

    // Where a library entry goes, left to right in the order it happens.
    path: { gap: t.space[4], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.color.surfaceRaised },
    pathTitle: { textStyle: 'heading', color: t.color.ink },
    stops: { gap: t.space[3] },
    stop: { gap: t.space[2], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: 1, borderColor: t.color.line },
    stopHome: { gap: t.space[2], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surface, borderWidth: t.layout.borderRing, borderColor: t.color.summit, boxShadow: t.shadow.card },
    stopStep: { textStyle: 'body-sm', color: t.color.inkFaint },
    stopStepHome: { textStyle: 'body-sm', color: t.color.summit, fontWeight: 700 },
    stopTitle: { textStyle: 'heading', color: t.color.ink },
    stopBody: { textStyle: 'body-sm', color: t.color.inkMuted },

    sections: { gap: t.space[6] },
    section: { gap: t.space[3], paddingTop: t.space[5], borderTopWidth: 1, borderColor: t.color.line },
    sectionTitle: { textStyle: 'title', color: t.color.ink },
    group: { gap: t.space[3], maxWidth: t.layout.measure },
    text: { textStyle: 'body', color: t.color.inkMuted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },

    close: { gap: t.space[4], padding: t.space[5], borderRadius: t.radius.lg, backgroundColor: t.color.surfaceRaised },
    closeText: { gap: t.space[2] },
    closeTitle: { textStyle: 'display-l', color: t.color.ink },
  },
  media: {
    lg: {
      slots: {
        head: { gap: t.space[5], paddingTop: t.space[5] },
        title: { textStyle: 'display-xl' },
        fact: { flexBasis: '20%' },
        path: { padding: t.space[5] },
        stops: { flexDirection: 'row', alignItems: 'stretch', gap: t.space[4] },
        stop: { flex: 1 },
        stopHome: { flex: 1 },
        section: { flexDirection: 'row', gap: t.space[6], paddingTop: t.space[6] },
        sectionTitle: { width: t.layout.railWidth, flexShrink: 0 },
        group: { flex: 1 },
        close: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space[6], padding: t.space[6] },
        closeText: { flex: 1 },
      },
    },
  },
});
