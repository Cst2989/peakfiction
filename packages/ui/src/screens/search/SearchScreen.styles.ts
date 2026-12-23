import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

export const styles = defineStyles('SearchScreen', {
  slots: {
    // Results are a reading column, not a full-width table.
    column: { gap: t.space[4], width: '100%', maxWidth: t.layout.searchMax },
    title: { textStyle: 'display-l', color: t.color.ink },
    note: { textStyle: 'body', color: t.color.inkMuted },
    people: {},
    list: { borderTopWidth: 1, borderColor: t.color.line },
  },
});
