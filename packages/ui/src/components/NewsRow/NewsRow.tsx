import { CoverArt } from '../CoverArt/CoverArt';
import { titleHref } from '../../data/format';
import type { TitleSummary } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './NewsRow.styles';

export type NewsRowItem = { title: TitleSummary; headline: string; detail: string };

/** "Chapter 371 is out" for a title the reader follows. The whole row opens the title. */
export function NewsRow({ item, last = false, when, unread = false, onOpen, testID }: { item: NewsRowItem; last?: boolean; /** "2 hours ago", for a notification. */ when?: string; /** Marks news the reader has not seen yet. */ unread?: boolean; onOpen?: () => void; testID?: string }) {
  const s = useStyles(styles, { last, unread });
  return (
    <Box as="li">
      <Pressable style={s.root} href={titleHref(item.title.id)} onPress={onOpen} label={`${unread ? 'New: ' : ''}${item.title.title}: ${item.headline}`} testID={testID ?? `news-${item.title.id}`}>
        <CoverArt title={item.title.title} src={item.title.cover} size="sm" />
        <Box style={s.text}>
          <Text style={s.headline} numberOfLines={1}>{item.headline}</Text>
          <Text style={s.title} numberOfLines={1}>{item.title.title}</Text>
          <Text style={s.detail} numberOfLines={2}>{when ? `${item.detail} · ${when}` : item.detail}</Text>
        </Box>
        {unread ? <Box style={s.dot} hidden /> : null}
      </Pressable>
    </Box>
  );
}
