import type { ReactNode } from 'react';
import { CoverArt } from '../CoverArt/CoverArt';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { gridStyles, styles } from './ListCard.styles';

export type ListCardProps = { name: string; count: number; description?: string | null; covers: ReadonlyArray<string | null>; href: string; /** Only its owner can see it: said in the card. */ hidden?: boolean; /** 'div' when it is not directly inside a list. */ as?: 'li' | 'div'; testID?: string };

/** A list: its first covers, its name and how many titles it holds. Opens the list. */
export function ListCard({ name, count, description, covers, href, hidden, as = 'li', testID }: ListCardProps) {
  const s = useStyles(styles);
  const shown = covers.slice(0, 4);
  return (
    <Box as={as}>
      <Pressable style={s.root} href={href} label={`${name}, ${count} ${count === 1 ? 'title' : 'titles'}`} testID={testID}>
        <Box style={s.shelf} hidden>
          {(shown.length > 0 ? shown : [null]).map((cover, i) => <CoverArt key={i} title={`${name} ${i}`} src={cover} size="sm" />)}
        </Box>
        <Box style={s.text}>
          <Text as="h3" style={s.name} numberOfLines={2}>{name}</Text>
          <Text style={s.meta} numberOfLines={2}>{`${hidden ? 'Hidden · ' : ''}${count} ${count === 1 ? 'title' : 'titles'}${description ? ` · ${description}` : ''}`}</Text>
        </Box>
      </Pressable>
    </Box>
  );
}

export function ListGrid({ children, testID }: { children: ReactNode; testID?: string }) {
  const s = useStyles(gridStyles);
  return <Box as="ul" style={s.root} testID={testID}>{children}</Box>;
}
