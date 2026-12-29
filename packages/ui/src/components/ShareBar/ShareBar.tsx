'use client';
import { useState } from 'react';
import { Button } from '../Button/Button';
import { useAppData } from '../../data/AppData';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { copyLink, openExternal } from '../../primitives/share';
import { Text } from '../../primitives/Text';
import { panelStyles, styles } from './ShareBar.styles';

export type ShareBarProps = {
  /** What the post says, without the link. */
  text: string;
  /** The page being shared, as a path in the app. */
  path: string;
  /** Makes the Bluesky button the main action. */
  primary?: boolean;
  size?: 'sm' | 'md';
  testID?: string;
};

/**
 * Ways to share a page. Bluesky and X open their own composers with the text and link
 * filled in, so the person posts it themselves and we need no permission to post.
 */
export function ShareBar({ text, path, primary, size = 'sm', testID = 'share' }: ShareBarProps) {
  const s = useStyles(styles);
  const { shareUrl, client, viewer } = useAppData();
  // What kind of page this is, from its address: counted with the share, never the page itself.
  const what = /^\/(title|list|review|profile)\//.exec(path)?.[1] ?? 'page';
  const count = (where: 'bluesky' | 'x' | 'copy') => { if (viewer) client.shared(where, what); };
  const [note, setNote] = useState<string | null>(null);
  const url = shareUrl(path);
  const copy = () => {
    count('copy');
    void copyLink(url).then((outcome) => setNote(outcome === 'copied' ? 'Link copied' : outcome === 'failed' ? `Could not copy. The link is ${url}` : null));
  };
  return (
    <Box style={s.root} testID={testID}>
      <Button size={size} icon="bluesky" variant={primary ? 'primary' : 'secondary'} onPress={() => { count('bluesky'); openExternal(`https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`); }} testID={`${testID}-bluesky`}>Bluesky</Button>
      <Button size={size} icon="x" variant="secondary" onPress={() => { count('x'); openExternal(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`); }} label="Share on X" testID={`${testID}-x`}>X</Button>
      <Button size={size} icon="link" variant="secondary" onPress={copy} testID={`${testID}-copy`}>Copy link</Button>
      {note ? <Text style={s.note} live="polite" testID={`${testID}-note`}>{note}</Text> : null}
    </Box>
  );
}

/** Sharing as a band of its own: what you are sharing and why on one side, the buttons on the other. */
export function SharePanel({ title, body, text, path, testID = 'share-panel' }: { title: string; body: string; text: string; path: string; testID?: string }) {
  const s = useStyles(panelStyles);
  return (
    <Box style={s.root} testID={testID}>
      <Box style={s.text}>
        <Text as="h2" style={s.title}>{title}</Text>
        <Text as="p" style={s.body}>{body}</Text>
      </Box>
      <ShareBar primary size="md" text={text} path={path} testID={`${testID}-buttons`} />
    </Box>
  );
}
