import { CoverArt } from '../CoverArt/CoverArt';
import { titleHref } from '../../data/format';
import type { NewsItem } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './NewsRow.styles';

/** "Chapter 371 is out" for a title the reader follows. The whole row opens the title. */
export function NewsRow({ item, last = false }: { item: NewsItem; last?: boolean }) {
  const s = useStyles(styles, { last });
  return (
    <Box as="li">
      <Pressable style={s.root} href={titleHref(item.title.id)} label={`${item.title.title}: ${item.headline}`} testID={`news-${item.title.id}`}>
        <CoverArt title={item.title.title} src={item.title.cover} size="sm" />
        <Box style={s.text}>
          <Text style={s.headline} numberOfLines={1}>{item.headline}</Text>
          <Text style={s.title} numberOfLines={1}>{item.title.title}</Text>
          <Text style={s.detail} numberOfLines={2}>{item.detail}</Text>
        </Box>
      </Pressable>
    </Box>
  );
}
