import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('Avatar', {
  slots: {
    root: {
      width: t.layout.avatarMd,
      height: t.layout.avatarMd,
      borderRadius: t.radius.pill,
      backgroundColor: t.color.surfaceRaised,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    initial: { textStyle: 'button', color: t.color.ink },
  },
});
