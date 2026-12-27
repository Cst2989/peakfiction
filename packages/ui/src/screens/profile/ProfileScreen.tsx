'use client';
import { useEffect, useState } from 'react';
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
import { useAppData } from '../../data/AppData';
import { useLibrary } from '../../data/useLibrary';
import { EndReached } from '../../primitives/EndReached';
import { entryDate, listHref, progressMeta, titleHref } from '../../data/format';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './ProfileScreen.styles';

type Filter = 'all' | Status;

/** Someone's library, as anyone can see it. Their entries are public records in their own account. */
function ProfilePage({ handle, topInset, onBack }: { handle: string; topInset?: number; /** Phone app: shows a Back button. */ onBack?: () => void }) {
  const s = useStyles(styles);
  const { viewer } = useAppData();
  const [filter, setFilter] = useState<Filter>('all');
  const loaded = useLibrary({ handle }, filter === 'all' ? null : filter);
  const { items, person } = loaded;
  // Who they are and the counts stay up while another filter loads.
  const [about, setAbout] = useState<{ handle: string; person: NonNullable<typeof person>; lists: typeof loaded.lists; facts: NonNullable<typeof loaded.facts> } | null>(null);
  useEffect(() => {
    if (person && loaded.facts) setAbout({ handle, person, lists: loaded.lists, facts: loaded.facts });
  }, [handle, person, loaded.lists, loaded.facts]);
  const shown = about && about.handle === handle ? about : null;
  const name = shown ? shown.person.displayName ?? shown.person.handle ?? 'Someone' : '';
  const total = shown?.facts.total ?? 0;
  const tabs = [
    { key: 'all' as Filter, label: 'All', count: total },
    ...STATUSES.map((status) => ({ key: status as Filter, label: statusWord(status), count: shown?.facts.counts[status] ?? 0 })),
  ];
  const average = shown?.facts.average ?? null;
  const peaks = shown?.facts.peaks ?? 0;
  const facts = [`${total} ${total === 1 ? 'title' : 'titles'}`, average !== null ? `average score ${average.toFixed(1)}` : null, peaks > 0 ? `${peaks} rated Peak` : null].filter(Boolean).join(' · ');
  return (
    <Page testID="screen-profile" topInset={topInset}>
      {onBack ? <Box style={s.back}><Button variant="ghost" size="sm" onPress={onBack} testID="back">Back</Button></Box> : null}
      {loaded.state === 'loading' && !shown ? <Skeleton kind="rows" count={8} cover="sm" label="Loading this library" testID="profile-loading" /> : null}
      {loaded.state === 'error' && !shown ? (
        <>
          <Text as="h1" style={s.name}>Nobody here by that name</Text>
          <Text as="p" style={s.note} testID="profile-error">Only people who have signed in to Peak Fiction have a page. Check the spelling of the handle.</Text>
          <Box style={s.actions}><Button size="sm" href="/search">Search</Button></Box>
        </>
      ) : null}
      {shown ? (
        <>
          <Box style={s.head}>
            <Avatar name={name} src={shown.person.avatarUrl} />
            <Box style={s.names}>
              <Text as="h1" style={s.name} numberOfLines={2}>{name}</Text>
              {shown.person.handle ? <Text style={s.handle} testID="profile-handle">{`@${shown.person.handle}${viewer?.did === shown.person.did ? ' · this is you' : ''}`}</Text> : null}
              <Text style={s.summary} testID="profile-summary">{facts}</Text>
            </Box>
          </Box>
          {shown.lists.length > 0 ? (
            <Section title="Lists">
              <ListGrid testID="profile-lists">
                {shown.lists.map((l) => <ListCard key={l.rkey} name={l.name} count={l.count} description={l.description} covers={l.covers} href={listHref(shown.person, l.rkey)} testID={`list-${l.rkey}`} />)}
              </ListGrid>
            </Section>
          ) : null}
          {total === 0 ? (
            <Text as="p" style={s.note}>Nothing in this library yet.</Text>
          ) : (
            <>
              <Tabs items={tabs} selected={filter} onSelect={setFilter} label="Filter by status" />
              {loaded.state === 'loading' ? (
                <Skeleton kind="rows" count={6} cover="sm" label="Loading this library" testID="profile-loading" />
              ) : loaded.state === 'error' ? (
                <Text as="p" style={s.note}>{loaded.message}</Text>
              ) : items.length > 0 ? (
                <>
                  <Box as="ul" style={s.list} testID="profile-list">
                    {items.map(({ title, entry }) => (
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
                  {loaded.loadingMore ? <Skeleton kind="rows" count={3} cover="sm" label="Loading more" testID="profile-more-loading" /> : null}
                  {loaded.moreFailed ? (
                    <Box style={s.actions}>
                      <Button size="sm" variant="secondary" onPress={loaded.retryMore} testID="profile-retry">Try again</Button>
                    </Box>
                  ) : null}
                  {loaded.hasMore && !loaded.moreFailed ? <EndReached key={items.length} onReach={loaded.loadMore} testID="profile-end" /> : null}
                </>
              ) : <Text as="p" style={s.note}>No titles with this status.</Text>}
            </>
          )}
        </>
      ) : null}
    </Page>
  );
}

/** Only for someone signed in: everyone else gets the welcome page. */
export const ProfileScreen = signedInOnly(ProfilePage);
