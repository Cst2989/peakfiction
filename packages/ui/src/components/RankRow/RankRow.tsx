import { CoverArt } from '../CoverArt/CoverArt';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './RankRow.styles';

export type RankRowProps = { /** Link to the cover image, when there is one. */ cover?: string | null; rank: number; title: string; meta: string; href?: string };

/** A title in a ranked list. The number is the rank, so the order means something. */
export function RankRow({ cover, rank, title, meta, href }: RankRowProps) {
  const s = useStyles(styles);
  return (
    <Box as="li" style={s.root}>
      <Text style={s.rank}>{String(rank)}</Text>
      <CoverArt title={title} src={cover} size="xs" />
      <Pressable style={s.body} href={href} label={title}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        <Text style={s.meta} numberOfLines={1}>{meta}</Text>
      </Pressable>
    </Box>
  );
}
