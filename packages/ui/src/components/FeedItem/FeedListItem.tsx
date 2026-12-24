import { Avatar } from '../Avatar/Avatar';
import { ListCard } from '../ListCard/ListCard';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './FeedItem.styles';

export type FeedListItemProps = {
  id: string;
  who: string;
  avatar?: string | null;
  when: string;
  name: string;
  count: number;
  description?: string | null;
  covers: ReadonlyArray<string | null>;
  /** The list's page. */
  href: string;
  whoHref: string;
  following?: boolean;
  last?: boolean;
};

/** Someone's public list in the feed: who made it, and the list as a small shelf. A row of a list that is not a `ul`. */
export function FeedListItem({ id, who, avatar, when, name, count, description, covers, href, whoHref, following, last }: FeedListItemProps) {
  const s = useStyles(styles, { last: Boolean(last) });
  return (
    <Box as="div" role="listitem" style={s.root} testID={`feed-${id}`}>
      <Box style={s.head}>
        <Pressable style={s.person} href={whoHref} label={`${who}, profile`} testID={`who-${id}`}>
          <Avatar name={who} src={avatar} />
          <Text style={s.who} numberOfLines={1}>
            <Text style={s.name}>{who}</Text>
            {' made a list'}
          </Text>
        </Pressable>
        {following ? <Text style={s.following} testID={`following-${id}`}>Following</Text> : null}
        <Text style={s.when}>{when}</Text>
      </Box>
      <Box style={s.listed}>
        <ListCard as="div" name={name} count={count} description={description} covers={covers} href={href} testID={`feed-list-${id}`} />
      </Box>
    </Box>
  );
}
