'use client';
import { useState } from 'react';
import { Avatar } from '../Avatar/Avatar';
import { Button } from '../Button/Button';
import { Score } from '../Score/Score';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './ReviewItem.styles';

export type ReviewItemProps = { id: string; who: string; avatar?: string | null; /** The person's page. */ whoHref: string; /** Such as "324 titles · 12 reviews". */ about?: string; when: string; score?: number | null; text: string; last?: boolean };

/** What one person wrote about a title. Long reviews start folded. */
export function ReviewItem({ id, who, avatar, whoHref, about, when, score, text, last }: ReviewItemProps) {
  const s = useStyles(styles, { last: Boolean(last) });
  const [open, setOpen] = useState(false);
  const long = text.length > 420 || text.split('\n').length > 6;
  return (
    <Box as="li" style={s.root} testID={`review-${id}`}>
      <Box style={s.head}>
        <Pressable style={s.person} href={whoHref} label={`${who}, profile`}>
          <Avatar name={who} src={avatar} />
          <Box style={s.names}>
            <Text style={s.name} numberOfLines={1}>{who}</Text>
            <Text style={s.when} numberOfLines={1}>{about ? `${about} · ${when}` : when}</Text>
          </Box>
        </Pressable>
        {score ? <Score value={score} /> : null}
      </Box>
      <Text as="p" style={s.text} numberOfLines={long && !open ? 6 : undefined}>{text}</Text>
      {long ? <Box style={s.more}><Button size="sm" variant="secondary" onPress={() => setOpen((v) => !v)} testID={`review-more-${id}`}>{open ? 'Show less' : 'Show more'}</Button></Box> : null}
    </Box>
  );
}
