'use client';
import { useState } from 'react';
import { Avatar } from '../../components/Avatar/Avatar';
import { Button } from '../../components/Button/Button';
import { ListCard, ListGrid } from '../../components/ListCard/ListCard';
import { Page } from '../../components/Page/Page';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { STATUSES, statusWord } from '../../components/Status/status';
import type { Status } from '../../components/Status/status';
import { Tabs } from '../../components/Tabs/Tabs';
import { TitleRow } from '../../components/TitleRow/TitleRow';
import { useAppData, useLoad } from '../../data/AppData';
import { entryDate, listHref, progressMeta, titleHref } from '../../data/format';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './ProfileScreen.styles';

type Filter = 'all' | Status;

/** Someone's library, as anyone can see it. Their entries are public records in their own account. */
export function ProfileScreen({ handle, topInset, onBack }: { handle: string; topInset?: number; /** Phone app: shows a Back button. */ onBack?: () => void }) {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  const [filter, setFilter] = useState<Filter>('all');
  const loaded = useLoad(() => client.person(handle), [handle, libraryVersion], `person:${handle.toLowerCase()}`);
  const items = loaded.state === 'done' ? loaded.data.items : [];
  const person = loaded.state === 'done' ? loaded.data.person : null;
  const name = person ? person.displayName ?? person.handle ?? 'Someone' : '';
  const tabs = [
    { key: 'all' as Filter, label: 'All', count: items.length },
    ...STATUSES.map((status) => ({ key: status as Filter, label: statusWord(status), count: items.filter((i) => i.entry.status === status).length })),
  ];
  const shown = filter === 'all' ? items : items.filter((i) => i.entry.status === filter);
  const scored = items.filter((i) => i.entry.score !== null);
  const average = scored.length > 0 ? (scored.reduce((sum, i) => sum + (i.entry.score ?? 0), 0) / scored.length).toFixed(1) : null;
  const peaks = items.filter((i) => i.entry.score === 10).length;
  const facts = [`${items.length} ${items.length === 1 ? 'title' : 'titles'}`, average ? `average score ${average}` : null, peaks > 0 ? `${peaks} rated Peak` : null].filter(Boolean).join(' · ');
  return (
    <Page testID="screen-profile" topInset={topInset}>
      {onBack ? <Box style={s.back}><Button variant="ghost" size="sm" onPress={onBack} testID="back">Back</Button></Box> : null}
      {loaded.state === 'loading' ? <Skeleton kind="rows" count={8} cover="sm" label="Loading this library" testID="profile-loading" /> : null}
      {loaded.state === 'error' ? (
        <>
          <Text as="h1" style={s.name}>Nobody here by that name</Text>
          <Text as="p" style={s.note} testID="profile-error">Only people who have signed in to Peak Fiction have a page. Check the spelling of the handle.</Text>
          <Box style={s.actions}><Button variant="secondary" href="/search">Search</Button></Box>
        </>
      ) : null}
      {person ? (
        <>
          <Box style={s.head}>
            <Avatar name={name} src={person.avatarUrl} />
            <Box style={s.names}>
              <Text as="h1" style={s.name} numberOfLines={2}>{name}</Text>
              {person.handle ? <Text style={s.handle} testID="profile-handle">{`@${person.handle}${viewer?.did === person.did ? ' · this is you' : ''}`}</Text> : null}
              <Text style={s.summary} testID="profile-summary">{facts}</Text>
            </Box>
          </Box>
          {loaded.state === 'done' && loaded.data.lists.length > 0 ? (
            <Section title="Lists">
              <ListGrid testID="profile-lists">
                {loaded.data.lists.map((l) => <ListCard key={l.rkey} name={l.name} count={l.count} description={l.description} covers={l.covers} href={listHref(person, l.rkey)} testID={`list-${l.rkey}`} />)}
              </ListGrid>
            </Section>
          ) : null}
          {items.length === 0 ? (
            <Text as="p" style={s.note}>Nothing in this library yet.</Text>
          ) : (
            <>
              <Tabs items={tabs} selected={filter} onSelect={setFilter} label="Filter by status" />
              {shown.length > 0 ? (
                <Box as="ul" style={s.list} testID="profile-list">
                  {shown.map(({ title, entry }) => (
                    <TitleRow
                      key={title.id}
                      id={String(title.id)}
                      title={title.title}
                      cover={title.cover}
                      nativeTitle={title.nativeTitle ?? undefined}
                      meta={progressMeta(title, entry)}
                      media={title.media}
                      status={entry.status}
                      date={entryDate(entry)}
                      score={entry.score ?? undefined}
                      href={titleHref(title.id)}
                    />
                  ))}
                </Box>
              ) : <Text as="p" style={s.note}>No titles with this status.</Text>}
            </>
          )}
        </>
      ) : null}
    </Page>
  );
}
