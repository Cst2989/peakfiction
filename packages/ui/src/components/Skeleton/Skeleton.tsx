import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pulse } from '../../primitives/Pulse';
import { lineStyles, styles } from './Skeleton.styles';

type CoverSize = 'xs' | 'sm' | 'feed' | 'md';

function Line({ width, tall }: { width: 'full' | 'long' | 'mid' | 'short'; tall?: boolean }) {
  const s = useStyles(lineStyles, { width, tall: Boolean(tall) });
  return <Box style={s.root} />;
}

export type SkeletonProps = {
  /** What is loading: a list of title rows, feed items, or a title page. */
  kind: 'rows' | 'feed' | 'title';
  /** How many rows or items to draw. */
  count?: number;
  /** Cover size, matching the rows that will replace this. */
  cover?: CoverSize;
  /** What a screen reader says while this shows. */
  label?: string;
  testID?: string;
};

/** Grey stand-ins shown while content loads. Shaped like what is coming, so nothing jumps. */
export function Skeleton({ kind, count = 4, cover = 'xs', label = 'Loading', testID }: SkeletonProps) {
  const s = useStyles(styles, { cover: kind === 'feed' || kind === 'title' ? (cover === 'xs' ? 'feed' : cover) : cover });
  const items = Array.from({ length: kind === 'title' ? 1 : count }, (_, i) => i);
  return (
    <Pulse style={s.root} label={label} testID={testID}>
      {kind === 'rows' ? items.map((i) => (
        <Box key={i} style={s.row}>
          <Box style={s.cover} />
          <Box style={s.lines}><Line width={i % 2 === 0 ? 'long' : 'mid'} tall /><Line width="short" /></Box>
        </Box>
      )) : null}
      {kind === 'feed' ? items.map((i) => (
        <Box key={i} style={s.feedItem}>
          <Box style={s.head}><Box style={s.avatar} /><Box style={s.lines}><Line width="mid" /></Box></Box>
          <Box style={s.main}>
            <Box style={s.cover} />
            <Box style={s.lines}><Line width={i % 2 === 0 ? 'long' : 'mid'} tall /><Line width="short" /><Line width="mid" /></Box>
          </Box>
        </Box>
      )) : null}
      {kind === 'title' ? (
        <Box style={s.titleHead}>
          <Box style={s.cover} />
          <Box style={s.lines}><Line width="long" tall /><Line width="mid" /><Line width="short" /><Line width="full" /><Line width="long" /></Box>
        </Box>
      ) : null}
    </Pulse>
  );
}
