import { Avatar } from '../Avatar/Avatar';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './PersonRow.styles';

export type PersonRowProps = { name: string; /** Shown under the name when it differs from it. */ handle?: string | null; avatar?: string | null; href: string; testID?: string };

/** A person in a list: their picture, name and handle. The whole row opens their page. */
export function PersonRow({ name, handle, avatar, href, testID }: PersonRowProps) {
  const s = useStyles(styles);
  return (
    <Box as="li">
      <Pressable style={s.root} href={href} label={`${name}, profile`} testID={testID}>
        <Avatar name={name} src={avatar} />
        <Box style={s.body}>
          <Text style={s.name} numberOfLines={1}>{name}</Text>
          {handle && handle !== name ? <Text style={s.handle} numberOfLines={1}>{`@${handle}`}</Text> : null}
        </Box>
      </Pressable>
    </Box>
  );
}
