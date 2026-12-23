'use client';
import { useState } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Picture } from '../../primitives/Picture';
import { Text } from '../../primitives/Text';
import { styles } from './Avatar.styles';

/** A person. Decorative: the name is always written next to it. Shows their picture, or their initial. */
export function Avatar({ name, src }: { name: string; src?: string | null }) {
  const s = useStyles(styles);
  const [failed, setFailed] = useState<string | null>(null);
  const real = src && failed !== src ? src : null;
  return (
    <Box style={s.root} hidden>
      {real ? <Picture src={real} onFail={() => setFailed(real)} /> : <Text style={s.initial}>{name.slice(0, 1).toUpperCase()}</Text>}
    </Box>
  );
}
