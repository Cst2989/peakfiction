import { Avatar } from '../Avatar/Avatar';
import { Button } from '../Button/Button';
import { CoverArt } from '../CoverArt/CoverArt';
import { Score } from '../Score/Score';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './FeedItem.styles';

export type FeedItemProps = { /** Link to the person's picture, when they have one. */ avatar?: string | null; /** Link to the cover image, when there is one. */ cover?: string | null;
  id: string;
  who: string;
  /** What they did, written to follow the name: "finished", "started reading", "dropped". */
  did: string;
  when: string;
  title: string;
  nativeTitle?: { text: string; lang: string };
  meta: string;
  score?: number;
  excerpt?: string;
  /** Already in the reader's library: no add button. */
  inLibrary?: boolean;
  /** Just added from this item: says so where the button was. */
  added?: boolean;
  onAdd?: () => void;
  last?: boolean;
  /** The title's page. */
  href?: string;
  /** The person's page. */
  whoHref?: string;
  /** A bigger cover, for wide screens where the feed has room. */
  large?: boolean;
  /** The reader follows this person on Bluesky. */
  following?: boolean;
  /** Inside a list that is not a `ul`: the row says it is a list item itself. */
  row?: boolean;
};

export function FeedItem({ cover, avatar, id, who, did, when, title, nativeTitle, meta, score, excerpt, inLibrary, added, onAdd, last, href, whoHref, large, following, row }: FeedItemProps) {
  const s = useStyles(styles, { last: Boolean(last) });
  return (
    <Box as={row ? 'div' : 'li'} role={row ? 'listitem' : undefined} style={s.root} testID={`feed-${id}`}>
      <Box style={s.head}>
        {whoHref ? (
          <Pressable style={s.person} href={whoHref} label={`${who}, profile`} testID={`who-${id}`}>
            <Avatar name={who} src={avatar} />
            <Text style={s.who} numberOfLines={1}>
              <Text style={s.name}>{who}</Text>
              {` ${did}`}
            </Text>
          </Pressable>
        ) : (
          <Box style={s.person}>
            <Avatar name={who} src={avatar} />
            <Text style={s.who} numberOfLines={1}>
              <Text style={s.name}>{who}</Text>
              {` ${did}`}
            </Text>
          </Box>
        )}
        {following ? <Text style={s.following} testID={`following-${id}`}>Following</Text> : null}
        <Text style={s.when}>{when}</Text>
      </Box>
      <Box style={s.main}>
        <CoverArt title={title} src={cover} size={large ? 'md' : 'feed'} />
        <Box style={s.body}>
          <Pressable style={s.titles} href={href} label={title}>
            <Text as="h3" style={s.title} numberOfLines={2}>{title}</Text>
            {nativeTitle ? <Text style={s.native} lang={nativeTitle.lang} numberOfLines={1}>{nativeTitle.text}</Text> : null}
            <Text style={s.meta}>{meta}</Text>
          </Pressable>
          {score ? <Score value={score} /> : null}
          {excerpt ? <Text as="p" style={s.excerpt} numberOfLines={large ? 5 : 3}>{excerpt}</Text> : null}
          {added ? <Text style={s.meta} live="polite" testID={`added-${id}`}>Added to My Fiction</Text> : null}
          {inLibrary || added ? null : (
            <Box style={s.actions}>
              <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} label={`Add to My Fiction, ${title}`} testID={`add-${id}`}>
                Add to My Fiction
              </Button>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
