import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { Button } from '../Button/Button';
import { styles } from './ErrorPanel.styles';

export type ErrorPanelProps = {
  /** What did not load, as a heading. */
  title?: string;
  /** What happened and what to do, in a sentence. */
  message: string;
  /** Tries again. Without it no button is shown. */
  onRetry?: () => void;
  /** broken: it failed to load. missing: there is nothing at this address. */
  kind?: 'broken' | 'missing';
  /** Other ways out, shown beside "Try again". */
  actions?: ReactNode;
  testID?: string;
};

/** Shown in place of something that failed to load: a small manga page, then what happened in plain words. */
const DRAWN = {
  broken: { sfx: 'ガーン', bubble: 'Eh?! The page is gone!', caption: 'Meanwhile, on our server', line: 'Something broke before this chapter could load.' },
  missing: { sfx: 'シーン', bubble: 'Hello? Is anyone here?', caption: 'Meanwhile, at this address', line: 'This chapter was never drawn.' },
} as const;

export function ErrorPanel({ title = 'This page did not load', message, kind = 'broken', onRetry, actions, testID }: ErrorPanelProps) {
  const s = useStyles(styles);
  const drawn = DRAWN[kind];
  return (
    <Box style={s.root} testID={testID}>
      {/* The drawing says nothing the words below do not: hidden from screen readers. */}
      <Box style={s.page} hidden>
        <Box style={s.row}>
          <Box style={s.sfxPanel}><Text style={s.sfx}>{drawn.sfx}</Text></Box>
          <Box style={s.talkPanel}>
            <Box style={s.bubble}><Text style={s.bubbleText}>{drawn.bubble}</Text></Box>
          </Box>
        </Box>
        <Box style={s.widePanel}>
          <Box style={s.caption}><Text style={s.captionText}>{drawn.caption}</Text></Box>
          <Text style={s.wideText}>{drawn.line}</Text>
        </Box>
      </Box>
      <Box style={s.text}>
        <Text as="h2" style={s.title}>{title}</Text>
        <Text as="p" style={s.body} live="assertive">{message}</Text>
      </Box>
      {onRetry || actions ? (
        <Box style={s.actions}>
          {onRetry ? <Button size="sm" onPress={onRetry} testID={testID ? `${testID}-retry` : undefined}>Try again</Button> : null}
          {actions}
        </Box>
      ) : null}
    </Box>
  );
}
