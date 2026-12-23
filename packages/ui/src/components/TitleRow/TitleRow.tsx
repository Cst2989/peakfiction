import { CoverArt } from '../CoverArt/CoverArt';
import { Score } from '../Score/Score';
import { StatusChip } from '../Status/StatusChip';
import type { Media, Status } from '../Status/status';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './TitleRow.styles';

export type TitleRowProps = { /** Link to the cover image, when there is one. */ cover?: string | null;
  id: string;
  title: string;
  nativeTitle?: { text: string; lang: string };
  meta: string;
  media: Media;
  status: Status;
  /** Already formatted for the reader's locale, such as "Finished Mar 2024". */
  date: string;
  score?: number;
  /** Where the row leads: the title's page. */
  href?: string;
};

export function TitleRow({ cover, id, title, nativeTitle, meta, media, status, date, score, href }: TitleRowProps) {
  const s = useStyles(styles);
  return (
    <Box as="li" style={s.root} testID={`title-${id}`}>
      <CoverArt title={title} src={cover} size="sm" />
      <Pressable style={s.body} href={href} label={title} testID={`open-${id}`}>
        <Text as="h3" style={s.title} numberOfLines={1}>{title}</Text>
        {nativeTitle ? <Text style={s.native} lang={nativeTitle.lang} numberOfLines={1}>{nativeTitle.text}</Text> : null}
        <Text style={s.meta} numberOfLines={1}>{meta}</Text>
        <Box style={s.inline}><StatusChip status={status} media={media} /></Box>
      </Pressable>
      <Box style={s.colStatus}><StatusChip status={status} media={media} /></Box>
      <Box style={s.colDate}><Text style={s.date}>{date}</Text></Box>
      <Box style={s.aside}>{score ? <Score value={score} showWord={false} /> : null}</Box>
    </Box>
  );
}
