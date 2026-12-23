import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// Navigation comes first in the document. It is shown under the content on
// phones and tablets, and above it from 1024px.
export const styles = defineStyles('AppShell', {
  slots: {
    root: { flex: 1, flexDirection: 'column-reverse', backgroundColor: t.color.bg },
    content: { flex: 1 },
  },
  media: { lg: { slots: { root: { flexDirection: 'column' } } } },
});
