import { Button } from '../Button/Button';
import { CoverArt } from '../CoverArt/CoverArt';
import { ProgressBar } from '../ProgressBar/ProgressBar';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './LibraryRow.styles';

export type LibraryRowProps = { /** Link to the cover image, when there is one. */ cover?: string | null;
  id: string;
  title: string;
  /** What is counted: episodes for anime, chapters for manga. */
  unit: 'episode' | 'chapter';
  progress: number;
  total: number;
  /** The title is still coming out: reaching the total means caught up, not finished. */
  ongoing?: boolean;
  onAdvance: () => void;
  last?: boolean;
  href?: string;
  /** While a save is under way. */
  busy?: boolean;
};

const NAME = { episode: 'Episode', chapter: 'Chapter' } as const;
const DONE = { episode: 'watched', chapter: 'read' } as const;

export function LibraryRow({ cover, id, title, unit, progress, total, ongoing, onAdvance, last, href, busy }: LibraryRowProps) {
  const s = useStyles(styles, { last: Boolean(last) });
  const finished = !ongoing && progress >= total;
  const caughtUp = Boolean(ongoing) && progress >= total;
  const where = caughtUp ? `${NAME[unit]} ${progress}, caught up` : `${NAME[unit]} ${progress} of ${total}${ongoing ? '+' : ''}`;
  return (
    <Box as="li" style={s.root} testID={`row-${id}`}>
      <CoverArt title={title} src={cover} size="sm" />
      <Box style={s.body}>
        <Pressable style={s.text} href={href} label={title}>
          <Text style={s.title} numberOfLines={2}>{title}</Text>
          <Text style={s.meta} testID={`progress-${id}`}>{finished ? 'Finished' : where}</Text>
        </Pressable>
        <ProgressBar value={Math.min(progress, total)} max={total} label={where} />
        {finished ? null : (
          <Box style={s.actions}>
            <Button
              variant="secondary"
              size="sm"
              icon="check"
              onPress={onAdvance}
              disabled={busy}
              label={`${NAME[unit]} ${progress + 1} ${DONE[unit]}, ${title}`}
              testID={`advance-${id}`}
            >
              {`${NAME[unit]} ${progress + 1}`}
            </Button>
          </Box>
        )}
      </Box>
    </Box>
  );
}
