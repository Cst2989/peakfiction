'use client';
import { useState } from 'react';
import { Button } from '../Button/Button';
import { useAppData } from '../../data/AppData';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { openExternal, shareLink } from '../../primitives/share';
import { Text } from '../../primitives/Text';
import { styles } from './ShareBar.styles';

export type ShareBarProps = { /** What the post says, without the link. */ text: string; /** The page being shared, as a path in the app. */ path: string; /** Makes the Bluesky button the main action. */ primary?: boolean; testID?: string };

/**
 * Ways to share a page. Bluesky opens its own composer with the text and link
 * filled in, so the person posts it themselves and we need no permission to post.
 */
export function ShareBar({ text, path, primary, testID = 'share' }: ShareBarProps) {
  const s = useStyles(styles);
  const { shareUrl } = useAppData();
  const [note, setNote] = useState<string | null>(null);
  const url = shareUrl(path);
  const more = () => {
    void shareLink({ text, url }).then((outcome) => setNote(outcome === 'copied' ? 'Link copied' : outcome === 'failed' ? `Could not share. The link is ${url}` : null));
  };
  return (
    <Box style={s.root} testID={testID}>
      <Button size="sm" variant={primary ? 'primary' : 'secondary'} onPress={() => openExternal(`https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`)} testID={`${testID}-bluesky`}>Share on Bluesky</Button>
      <Button size="sm" variant="ghost" onPress={more} testID={`${testID}-more`}>Share or copy link</Button>
      {note ? <Text style={s.note} live="polite" testID={`${testID}-note`}>{note}</Text> : null}
    </Box>
  );
}
