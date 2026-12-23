import { Button } from '../Button/Button';
import { CoverArt } from '../CoverArt/CoverArt';
import { statusWord } from '../Status/status';
import type { Status } from '../Status/status';
import { titleHref } from '../../data/format';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { entryMeta } from '../../screens/search/types';
import type { SearchEntry, SearchGroup } from '../../screens/search/types';
import { entryStyles, styles } from './ResultGroup.styles';

const SHOWN = 6;

type EntryProps = { entry: SearchEntry; groupTitle: string; status: Status | undefined; busy: boolean; onAdd: () => void };

function Entry({ entry, groupTitle, status, busy, onAdd }: EntryProps) {
  const s = useStyles(entryStyles);
  const kind = entry.media === 'anime' ? 'Anime' : 'Manga';
  // The entry's own title only when it differs from the heading above it.
  const line = entry.title === groupTitle ? kind : `${kind}: ${entry.title}`;
  return (
    <Box as="li" style={s.root} testID={`entry-${entry.media}-${entry.id}`}>
      <Pressable style={s.text} href={titleHref(entry.id)} label={`${kind} ${entry.title}, open`} testID={`open-${entry.id}`}>
        <Text style={s.kind} numberOfLines={1}>{line}</Text>
        <Text style={s.meta} numberOfLines={1}>{entryMeta(entry)}</Text>
      </Pressable>
      {status ? (
        <Button variant="ghost" size="sm" icon="check" href={titleHref(entry.id)} label={`${statusWord(status, entry.media)}, ${kind} ${entry.title}. Open to change.`} testID={`toggle-${entry.media}-${entry.id}`}>
          {statusWord(status, entry.media)}
        </Button>
      ) : (
        <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} disabled={busy} label={`Add, ${kind} ${entry.title}`} testID={`toggle-${entry.media}-${entry.id}`}>
          Add
        </Button>
      )}
    </Box>
  );
}

export type ResultGroupProps = { group: SearchGroup; library: ReadonlyMap<number, Status>; busy: ReadonlySet<number>; onAdd: (entry: SearchEntry) => void };

/** One work, with each version of it (anime, manga, novel…) as its own line that can be added on its own. */
export function ResultGroup({ group, library, busy, onAdd }: ResultGroupProps) {
  const s = useStyles(styles);
  const shown = group.entries.slice(0, SHOWN);
  const hidden = group.entries.length - shown.length;
  return (
    <Box as="li" style={s.root} testID={`group-${group.key}`}>
      <CoverArt title={group.title} src={group.entries.find((e) => e.cover)?.cover} size="sm" />
      <Box style={s.body}>
        <Box style={s.titles}>
          <Text as="h2" style={s.title} numberOfLines={2}>{group.title}</Text>
          {group.nativeTitle ? <Text style={s.native} lang={group.nativeTitle.lang} numberOfLines={1}>{group.nativeTitle.text}</Text> : null}
        </Box>
        <Box as="ul" style={s.entries}>
          {shown.map((entry) => (
            <Entry key={entry.id} entry={entry} groupTitle={group.title} status={library.get(entry.id)} busy={busy.has(entry.id)} onAdd={() => onAdd(entry)} />
          ))}
        </Box>
        {hidden > 0 ? <Text style={s.more}>{`${hidden} more ${hidden === 1 ? 'version' : 'versions'}`}</Text> : null}
      </Box>
    </Box>
  );
}
