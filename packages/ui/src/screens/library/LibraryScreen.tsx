'use client';
import { ErrorPanel } from '../../components/ErrorPanel/ErrorPanel';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Field } from '../../components/Field/Field';
import { ListCard, ListGrid } from '../../components/ListCard/ListCard';
import { Page } from '../../components/Page/Page';
import { STATUSES, statusWord } from '../../components/Status/status';
import type { Status } from '../../components/Status/status';
import { Tabs } from '../../components/Tabs/Tabs';
import { TitleRow } from '../../components/TitleRow/TitleRow';
import { useAppData, useLoad } from '../../data/AppData';
import { useLibrary } from '../../data/useLibrary';
import { EndReached } from '../../primitives/EndReached';
import { ApiError } from '../../data/client';
import { listHref } from '../../data/format';
import { entryDate, progressMeta, titleHref } from '../../data/format';
import { useNavigate } from '../../primitives/LinkProvider';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './LibraryScreen.styles';

type Filter = 'all' | Status;

function Empty({ title, text, action }: { title: string; text: string; action?: { label: string; href: string; testID: string } }) {
  const s = useStyles(styles);
  return (
    <Box style={s.empty} testID="library-empty">
      <Text as="h2" style={s.emptyTitle}>{title}</Text>
      <Text as="p" style={s.emptyText}>{text}</Text>
      {action ? <Box style={s.emptyActions}><Button size="sm" href={action.href} testID={action.testID}>{action.label}</Button></Box> : null}
    </Box>
  );
}

/** Your lists, and a way to start a new one. */
function MyLists() {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion, libraryChanged } = useAppData();
  const navigate = useNavigate();
  const loaded = useLoad(() => client.lists(), [viewer?.did ?? null, libraryVersion], `lists:${viewer?.did ?? ''}`);
  const [name, setName] = useState('');
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const create = () => {
    if (name.trim() === '' || busy || !viewer) return;
    setBusy(true);
    setProblem(null);
    client.createList({ name, hidden }).then(
      (list) => {
        setName('');
        libraryChanged();
        navigate(listHref(viewer, list.rkey));
      },
      (error: unknown) => setProblem(error instanceof ApiError ? error.message : 'The list was not created. Try again.'),
    ).finally(() => setBusy(false));
  };
  return (
    <Box style={s.lists} testID="my-lists">
      <Box style={s.newList}>
        <Box style={s.newListField}><Field value={name} onChangeText={setName} onSubmit={create} label="Name of a new list" placeholder="New list, such as Comfort rewatches" maxLength={100} testID="new-list-name" /></Box>
        <Button onPress={create} disabled={busy || name.trim() === ''} icon="plus" testID="new-list-create">Create list</Button>
      </Box>
      {name.trim() !== '' ? (
        <ChoiceGroup testID="new-list-visibility">
          <Choice selected={!hidden} onPress={() => setHidden(false)} label="Public: on your profile and in the feed" testID="new-list-public">Public</Choice>
          <Choice selected={hidden} onPress={() => setHidden(true)} label="Hidden: only you see it on Peak Fiction" testID="new-list-hidden">Hidden</Choice>
        </ChoiceGroup>
      ) : null}
      {problem ? <Text style={s.problem} live="assertive" testID="new-list-problem">{problem}</Text> : null}
      {loaded.state === 'loading' ? <Skeleton kind="rows" count={3} cover="sm" label="Loading your lists" /> : null}
      {loaded.state === 'error' ? <Text as="p" style={s.emptyText}>{loaded.message}</Text> : null}
      {loaded.state === 'done' && loaded.data.lists.length === 0 ? (
        <Empty title="No lists yet" text="A list groups titles your way: favourites, what to watch with a friend, the best of a year. Lists are saved to your own account. They are public and can be shared, unless you hide one." />
      ) : null}
      {loaded.state === 'done' && loaded.data.lists.length > 0 && viewer ? (
        <ListGrid testID="my-lists-grid">
          {loaded.data.lists.map((l) => <ListCard key={l.rkey} name={l.name} count={l.count} description={l.description} covers={l.covers} hidden={l.hidden} href={listHref(viewer, l.rkey)} testID={`list-${l.rkey}`} />)}
        </ListGrid>
      ) : null}
    </Box>
  );
}

function LibraryPage({ topInset, status }: { topInset?: number; /** Opens on this status, as from Home's "See more". */ status?: string }) {
  const s = useStyles(styles);
  const { viewer } = useAppData();
  const asked = STATUSES.find((x) => x === status) ?? null;
  const [filter, setFilter] = useState<Filter>(asked ?? 'all');
  // The phone app keeps this screen alive between visits, so a new request has to be applied to it.
  useEffect(() => {
    if (asked) setFilter(asked);
  }, [asked]);
  const [view, setView] = useState<'titles' | 'lists'>('titles');
  const loaded = useLibrary('me', filter === 'all' ? null : filter, viewer !== null);
  const { items, facts } = loaded;
  const total = facts?.total ?? 0;
  const tabs = [
    { key: 'all' as Filter, label: 'All', count: total },
    ...STATUSES.map((status) => ({ key: status as Filter, label: statusWord(status), count: facts?.counts[status] ?? 0 })),
  ];
  const inFilter = filter === 'all' ? total : facts?.counts[filter] ?? 0;
  const signedOut = viewer === null || (loaded.state === 'error' && loaded.signedOut);
  return (
    <Page testID="screen-my-fiction" topInset={topInset}>
      <Box style={s.head}>
        <Text as="h1" style={s.title}>My Fiction</Text>
        {viewer !== null && facts ? <Text style={s.summary} testID="library-count">{`${inFilter} of ${total} ${total === 1 ? 'title' : 'titles'}`}</Text> : null}
      </Box>
      {signedOut ? null : <Tabs items={[{ key: 'titles', label: 'Titles' }, { key: 'lists', label: 'Lists' }]} selected={view} onSelect={setView} label="Titles or lists" />}
      {!signedOut && view === 'lists' ? (
        <MyLists />
      ) : signedOut ? (
        <Empty title="Your library lives in your own account" text="Sign in to keep track of what you watch and read. Entries are saved to your account, so they stay yours." action={{ label: 'Sign in', href: '/more', testID: 'library-sign-in' }} />
      ) : loaded.state === 'error' ? (
        <ErrorPanel title="Your library did not load" message={loaded.message} onRetry={loaded.reload} testID="library-error" />
      ) : facts === null ? (
        <Skeleton kind="rows" count={8} cover="sm" label="Loading your library" testID="library-loading" />
      ) : total === 0 ? (
        <Empty title="Nothing here yet" text="Find an anime or manga and add it. It shows up here." action={{ label: 'Search titles', href: '/search', testID: 'library-search' }} />
      ) : (
        <>
          <Tabs items={tabs} selected={filter} onSelect={setFilter} label="Filter by status" />
          {loaded.state === 'loading' ? (
            <Skeleton kind="rows" count={Math.min(Math.max(inFilter, 1), 8)} cover="sm" label="Loading your library" testID="library-loading" />
          ) : items.length > 0 ? (
            <>
              <Box as="ul" style={s.list} testID="library-list">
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
              {loaded.loadingMore ? <Skeleton kind="rows" count={3} cover="sm" label="Loading more" testID="library-more-loading" /> : null}
              {loaded.moreFailed ? (
                <Box style={s.more}>
                  <Text as="p" style={s.emptyText}>More did not load.</Text>
                  <Button size="sm" variant="secondary" onPress={loaded.retryMore} testID="library-retry">Try again</Button>
                </Box>
              ) : null}
              {loaded.hasMore && !loaded.moreFailed ? <EndReached key={items.length} onReach={loaded.loadMore} testID="library-end" /> : null}
            </>
          ) : (
            <Empty title="Nothing here" text="No titles with this status yet. Pick another filter." />
          )}
        </>
      )}
    </Page>
  );
}

/** Only for someone signed in: everyone else gets the welcome page. */
export const LibraryScreen = signedInOnly(LibraryPage);
