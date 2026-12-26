import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('TitlePeek', {
  slots: {
    card: { gap: t.space[2], padding: t.space[4], borderRadius: t.radius.md, backgroundColor: t.color.surfaceRaised, borderWidth: 1, borderColor: t.color.lineStrong, boxShadow: t.shadow.sheet },
    name: { textStyle: 'heading-sm', color: t.color.ink },
    also: { textStyle: 'body-sm', color: t.color.inkMuted },
    about: { textStyle: 'body-sm', color: t.color.ink },
  },
});
