'use client';
import { useState } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Picture } from '../../primitives/Picture';
import { artFor } from './art';
import { Drawing } from './Drawing';
import { styles } from './CoverArt.styles';

export type CoverArtProps = {
  /** The title. Picks the stand-in drawing; never shown or read, the title is always next to the cover. */
  title: string;
  /** Link to the real cover. Without one, or when it does not load, the drawing is shown. */
  src?: string | null;
  size?: 'xs' | 'sm' | 'feed' | 'md' | 'fill';
};

/** A title's cover: the real one when we have it, otherwise a drawing made from the title. */
export function CoverArt({ title, src, size = 'sm' }: CoverArtProps) {
  const s = useStyles(styles, { size, tone: artFor(title).tone });
  const [failed, setFailed] = useState<string | null>(null);
  const real = src && failed !== src ? src : null;
  return (
    <Box style={real ? s.photo : s.root} hidden>
      {real ? <Picture src={real} onFail={() => setFailed(real)} /> : <Drawing seed={title} dots={s.dots} ridge={s.ridge} />}
    </Box>
  );
}
