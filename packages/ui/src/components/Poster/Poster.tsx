import type { ReactNode } from 'react';
import { CoverArt } from '../CoverArt/CoverArt';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { gridStyles, styles } from './Poster.styles';

export type PosterProps = { title: string; meta: string; cover?: string | null; href: string };

/** A title as its cover with the name under it. Opens the title. */
export function Poster({ title, meta, cover, href }: PosterProps) {
  const s = useStyles(styles);
  return (
    <Box as="li" style={s.item}>
      <Pressable style={s.root} href={href} label={title}>
        <CoverArt title={title} src={cover} size="fill" />
        <Box style={s.text}>
          <Text style={s.title} numberOfLines={2}>{title}</Text>
          <Text style={s.meta} numberOfLines={1}>{meta}</Text>
        </Box>
      </Pressable>
    </Box>
  );
}

/** Posters side by side, wrapping onto as many rows as they need. */
export function PosterGrid({ children, testID }: { children: ReactNode; testID?: string }) {
  const s = useStyles(gridStyles);
  return <Box as="ul" style={s.root} testID={testID}>{children}</Box>;
}
