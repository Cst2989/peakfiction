import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// A short "that worked", shown over the page for a few seconds. Ink on paper turned around, so it reads on any screen.
export const styles = defineStyles('Toast', {
  slots: {
    root: { flexDirection: 'row', alignItems: 'center', gap: t.space[2], maxWidth: t.layout.fieldMax, paddingBlock: t.space[3], paddingInline: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.ink, boxShadow: t.shadow.card },
    icon: { width: t.layout.iconSm, height: t.layout.iconSm, color: t.color.screentone },
    text: { textStyle: 'button-sm', color: t.color.bg, flexShrink: 1 },
  },
});
