'use client';
import { CoverArt } from '../CoverArt/CoverArt';
import { Tag, TagGroup } from '../Tag/Tag';
import { tagHref, titleHref, titleMeta } from '../../data/format';
import type { PickedTitle } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './PickRow.styles';

const proper = (text: string): string => text.replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase());

export type PickRowProps = { pick: PickedTitle; cover?: 'feed' | 'md'; last?: boolean; as?: 'li' | 'div'; /** 'about' shows what the title is about, 'why' the reason it was picked. A title with no description shows the reason. */ show?: 'about' | 'why' };

/** A recommended title with the reason it was picked and the tags it shares with the reader's taste. */
export function PickRow({ pick, cover = 'feed', last = false, as = 'li', show = 'why' }: PickRowProps) {
  const s = useStyles(styles, { last });
  const t = pick.title;
  // A well-loved pick already states its rating in the reason.
  const rated = pick.kind !== 'must' && pick.outside !== null ? `rated ${pick.outside.toFixed(1)} elsewhere` : null;
  return (
    <Box as={as} style={s.root} testID={`pick-${t.id}`}>
      <CoverArt title={t.title} src={t.cover} size={cover} />
      <Box style={s.body}>
        <Pressable style={s.name} href={titleHref(t.id)} label={t.title}>
          <Text style={s.title} numberOfLines={2}>{t.title}</Text>
          <Text style={s.meta} numberOfLines={1}>{[titleMeta(t), rated].filter(Boolean).join(' · ')}</Text>
        </Pressable>
        {show === 'about' && pick.description
          ? <Text style={s.about} numberOfLines={3}>{pick.description}</Text>
          : <Text style={s.reason}>{pick.reason}</Text>}
        {pick.shared.length > 0 ? (
          <TagGroup label="What it has in common with your taste">
            {pick.shared.map((tag) => <Tag key={tag} href={tagHref(tag)} label={`More with the tag ${tag}`}>{proper(tag)}</Tag>)}
          </TagGroup>
        ) : null}
      </Box>
    </Box>
  );
}
