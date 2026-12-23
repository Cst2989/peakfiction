'use client';
import { useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Page } from '../../components/Page/Page';
import { STATUSES, statusWord } from '../../components/Status/status';
import type { Status } from '../../components/Status/status';
import { Tabs } from '../../components/Tabs/Tabs';
import { TitleRow } from '../../components/TitleRow/TitleRow';
import { useAppData, useMyLibrary } from '../../data/AppData';
import { entryDate, progressMeta, titleHref } from '../../data/format';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './LibraryScreen.styles';

type Filter = 'all' | Status;

function Empty({ title, text, action }: { title: string; text: string; action?: { label: string; href: string; testID: string } }) {
  const s = useStyles(styles);
  return (
    <Box style={s.empty} testID="library-empty">
      <Text as="h2" style={s.emptyTitle}>{title}</Text>
      <Text as="p" style={s.emptyText}>{text}</Text>
      {action ? <Box style={s.emptyActions}><Button href={action.href} testID={action.testID}>{action.label}</Button></Box> : null}
    </Box>
  );
}

export function LibraryScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { viewer } = useAppData();
  const [filter, setFilter] = useState<Filter>('all');
  const loaded = useMyLibrary();
  const items = loaded.state === 'done' ? loaded.data : [];
  const tabs = [
    { key: 'all' as Filter, label: 'All', count: items.length },
    ...STATUSES.map((status) => ({ key: status as Filter, label: statusWord(status), count: items.filter((i) => i.entry.status === status).length })),
  ];
  const shown = filter === 'all' ? items : items.filter((i) => i.entry.status === filter);
  const signedOut = viewer === null || (loaded.state === 'error' && loaded.signedOut);
  return (
    <Page testID="screen-my-fiction" topInset={topInset}>
      <Box style={s.head}>
        <Text as="h1" style={s.title}>My Fiction</Text>
        {viewer !== null && loaded.state === 'done' && (viewer || items.length > 0) ? <Text style={s.summary} testID="library-count">{`${shown.length} of ${items.length} ${items.length === 1 ? 'title' : 'titles'}`}</Text> : null}
      </Box>
      {signedOut ? (
        <Empty title="Your library lives in your own account" text="Sign in to keep track of what you watch and read. Entries are saved to your account, so they stay yours." action={{ label: 'Sign in', href: '/more', testID: 'library-sign-in' }} />
      ) : (viewer === undefined && items.length === 0) || loaded.state === 'loading' ? (
        <Skeleton kind="rows" count={8} cover="sm" label="Loading your library" testID="library-loading" />
      ) : loaded.state === 'error' ? (
        <Empty title="Your library did not load" text={loaded.message} />
      ) : items.length === 0 ? (
        <Empty title="Nothing here yet" text="Find an anime or manga and add it. It shows up here." action={{ label: 'Search titles', href: '/search', testID: 'library-search' }} />
      ) : (
        <>
          <Tabs items={tabs} selected={filter} onSelect={setFilter} label="Filter by status" />
          {shown.length > 0 ? (
            <Box as="ul" style={s.list}>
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
          ) : (
            <Empty title="Nothing here" text="No titles with this status yet. Pick another filter." />
          )}
        </>
      )}
    </Page>
  );
}
