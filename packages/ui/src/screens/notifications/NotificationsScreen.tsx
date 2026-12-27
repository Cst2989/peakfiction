'use client';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { EmptyState } from '../../components/EmptyState/EmptyState';
import { ErrorPanel } from '../../components/ErrorPanel/ErrorPanel';
import { NewsRow } from '../../components/NewsRow/NewsRow';
import { Page } from '../../components/Page/Page';
import { Panel } from '../../components/Panel/Panel';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useAppData } from '../../data/AppData';
import { ago } from '../../data/format';
import { useUnread } from '../../data/useUnread';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { EndReached } from '../../primitives/EndReached';
import { Text } from '../../primitives/Text';
import { styles } from './NotificationsScreen.styles';

/** News about the titles the reader follows: new chapters, anime that started, new seasons and new manga of a series they have. */
export function NotificationsScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { client, viewer } = useAppData();
  const queries = useQueryClient();
  const { unread, setUnread } = useUnread();
  const key = useMemo(() => ['notices', viewer?.did ?? ''] as const, [viewer?.did]);
  const found = useInfiniteQuery({
    queryKey: key,
    enabled: Boolean(viewer),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => client.notices(pageParam || undefined),
    getNextPageParam: (last) => last.next ?? undefined,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const items = useMemo(() => (found.data?.pages ?? []).flatMap((p) => p.items), [found.data]);
  const fresh = found.data?.pages[0]?.unread;
  useEffect(() => {
    if (fresh !== undefined) setUnread(fresh);
  }, [fresh, setUnread]);
  // What was unread when the page opened keeps its mark while the reader looks, even after it is marked read.
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const isNew = (id: number, read: boolean) => !read && !seen.has(id);
  const open = (id: number, read: boolean) => {
    if (read || seen.has(id)) return;
    setSeen((was) => new Set(was).add(id));
    setUnread(Math.max(0, unread - 1));
    void client.markRead([id]).catch(() => {});
  };
  const readAll = () => {
    setBusy(true);
    client.markRead().then(
      () => {
        setUnread(0);
        return queries.invalidateQueries({ queryKey: key });
      },
      () => {},
    ).finally(() => setBusy(false));
  };
  return (
    <Page testID="screen-notifications" topInset={topInset}>
      <Box style={s.head}>
        <Text as="h1" style={s.title}>Notifications</Text>
        {viewer && unread > 0 ? <Button size="sm" variant="secondary" onPress={readAll} disabled={busy} testID="notices-read-all">Mark all as read</Button> : null}
      </Box>
      <Box style={s.body}>
        {viewer === null ? (
          <Panel title="Sign in to get news" body="When a new chapter is out, a show on your plan starts airing, or a new season of something you watched is announced, it shows up here." action={<Button size="sm" href="/more" testID="notices-sign-in">Sign in</Button>} />
        ) : viewer === undefined || found.isPending ? (
          <Skeleton kind="rows" count={6} cover="sm" label="Loading your notifications" testID="notices-loading" />
        ) : found.isError && !found.data ? (
          <ErrorPanel title="Your notifications did not load" message="Something went wrong on our side." onRetry={() => void found.refetch()} testID="notices-error" />
        ) : items.length === 0 ? (
          <EmptyState testID="notices-empty" title="Nothing new yet" body="You are told when a new chapter of a manga you are reading is out, when an anime on your plan starts airing, and when a new season or a new manga of a series in your library is announced." />
        ) : (
          <>
            <Box as="ul" style={s.list} testID="notices-list">
              {items.map((n, i) => <NewsRow key={n.id} item={n} when={ago(n.at)} unread={isNew(n.id, n.read)} onOpen={() => open(n.id, n.read)} last={i === items.length - 1} testID={`notice-${n.id}`} />)}
            </Box>
            {found.isFetchingNextPage ? <Skeleton kind="rows" count={3} cover="sm" label="Loading more" /> : null}
            {found.isFetchNextPageError ? (
              <Box style={s.more}>
                <Text as="p" style={s.note}>More did not load.</Text>
                <Button size="sm" variant="secondary" onPress={() => void found.fetchNextPage()} testID="notices-retry">Try again</Button>
              </Box>
            ) : null}
            {found.hasNextPage && !found.isFetchNextPageError ? <EndReached key={items.length} onReach={() => { if (!found.isFetchingNextPage) void found.fetchNextPage(); }} testID="notices-end" /> : null}
          </>
        )}
      </Box>
    </Page>
  );
}
