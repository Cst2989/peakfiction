import { t } from '@peakfiction/tokens';
import { defineStyles } from '../../engine/defineStyles';

// An error drawn as a torn-out manga page: a sound effect, a startled speech bubble and a
// narration box, then in plain words what happened and the way out.
export const styles = defineStyles('ErrorPanel', {
  slots: {
    root: { gap: t.space[4], maxWidth: t.layout.measure, alignSelf: 'stretch' },
    // The page: white gutters between inked panels.
    page: { gap: t.space[2], padding: t.space[2], backgroundColor: t.color.surface, borderWidth: t.layout.borderControl, borderColor: t.color.ink, borderRadius: t.radius.sm },
    row: { flexDirection: 'row', gap: t.space[2] },
    sfxPanel: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBlock: t.space[5], paddingInline: t.space[2], overflow: 'hidden', backgroundColor: t.color.screentone, borderWidth: t.layout.borderControl, borderColor: t.color.ink },
    sfx: { textStyle: 'display-l', color: t.color.onScreentone, transform: [{ rotate: '-8deg' }] },
    talkPanel: { flex: 1, justifyContent: 'center', padding: t.space[3], backgroundColor: t.color.bg, borderWidth: t.layout.borderControl, borderColor: t.color.ink },
    bubble: { paddingBlock: t.space[3], paddingInline: t.space[3], backgroundColor: t.color.surface, borderWidth: t.layout.borderControl, borderColor: t.color.ink, borderRadius: t.radius.lg },
    bubbleText: { textStyle: 'heading-sm', color: t.color.ink, textAlign: 'center' },
    widePanel: { gap: t.space[3], padding: t.space[4], backgroundColor: t.color.summit, borderWidth: t.layout.borderControl, borderColor: t.color.ink },
    caption: { alignSelf: 'flex-start', paddingBlock: t.space[1], paddingInline: t.space[2], backgroundColor: t.color.surface, borderWidth: t.layout.borderControl, borderColor: t.color.ink },
    captionText: { textStyle: 'label', color: t.color.ink },
    wideText: { textStyle: 'heading', color: t.color.onSummit },
    text: { gap: t.space[1] },
    title: { textStyle: 'heading', color: t.color.ink },
    body: { textStyle: 'body-sm', color: t.color.inkMuted },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] },
  },
});
