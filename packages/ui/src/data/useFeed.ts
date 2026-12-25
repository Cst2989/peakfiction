'use client';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';
import { useAppData } from './AppData';
import type { Activity } from './types';

export type FeedScope = 'everyone' | 'following';
type Page = { items: Activity[]; next: string | null; /** When this page was read. */ at: number };

const idOf = (a: Activity): string => `${a.actor.did}-${a.title.id}`;
const stampOf = (page: Page | undefined): string => {
  const first = page?.items[0];
  return first ? `${idOf(first)}-${first.entry.updatedAt}` : '';
};

// The library version the cached feeds were read under. A change made on another screen
// must not leave an old feed waiting when the reader comes back.
let readUnder = 0;

/**
 * The feed, a page at a time, kept while the reader is elsewhere so coming back is instant.
 *
 * New activity never moves what the reader is looking at: the top of the feed is checked
 * quietly, and `applyNew` swaps it in. Callers call that only when the reader is at the top.
 */
export function useFeed({ media, scope }: { media?: 'anime' | 'manga'; scope: FeedScope }) {
  const { client, viewer, libraryVersion } = useAppData();
  const queries = useQueryClient();
  const who = viewer ? viewer.did : 'nobody';
  const mine = viewer ? (scope === 'following' ? 'following' as const : 'ranked' as const) : undefined;
  const key = useMemo(() => ['feed', who, mine ?? 'shared', media ?? 'all'] as const, [who, mine, media]);
  const headKey = useMemo(() => ['feed-head', ...key.slice(1)] as const, [key]);
  const known = viewer !== undefined;

  useEffect(() => {
    if (libraryVersion === readUnder) return;
    readUnder = libraryVersion;
    void queries.resetQueries({ queryKey: ['feed'] });
    queries.removeQueries({ queryKey: ['feed-head'] });
  }, [libraryVersion, queries]);

  const feed = useInfiniteQuery({
    queryKey: key,
    enabled: known,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<Page> => {
      const page = { ...(await client.feed({ media, mine, before: pageParam ?? undefined, fresh: pageParam ? undefined : libraryVersion || undefined })), at: Date.now() };
      // The first page is also the newest look at the top of the feed.
      if (!pageParam) queries.setQueryData(headKey, page);
      return page;
    },
    getNextPageParam: (last) => last.next ?? undefined,
    staleTime: Infinity,
    gcTime: 15 * 60_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const first = feed.data?.pages[0];

  // A quiet look at the top of the feed: when the reader comes back, returns to the tab, and once a minute.
  const head = useQuery({
    queryKey: headKey,
    enabled: known && first !== undefined,
    queryFn: async (): Promise<Page> => ({ ...(await client.feed({ media, mine })), at: Date.now() }),
    staleTime: 30_000,
    gcTime: 15 * 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const newer = head.data && first && head.data.at > first.at && stampOf(head.data) !== stampOf(first) ? head.data : null;
  const applyNew = useCallback(() => {
    if (newer) queries.setQueryData<InfiniteData<Page, string | null>>(key, { pages: [newer], pageParams: [null] });
  }, [newer, queries, key]);

  const items = useMemo(() => {
    // An entry that changed between two reads can come twice: the first one wins.
    const seen = new Set<string>();
    return (feed.data?.pages ?? []).flatMap((p) => p.items).filter((a) => (seen.has(idOf(a)) ? false : (seen.add(idOf(a)), true)));
  }, [feed.data]);

  const { fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = feed;
  // A page can come back with nothing new to show while more is still to come. The list
  // would never ask again, since it did not grow, so the next page is fetched here.
  const pageCount = feed.data?.pages.length ?? 0;
  const lastWasEmpty = pageCount > 0 && feed.data?.pages[pageCount - 1]?.items.length === 0;
  useEffect(() => {
    if (lastWasEmpty && hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [lastWasEmpty, pageCount, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  return {
    /** Changes when the reader would be looking at a different feed. */
    id: key.join(':'),
    items,
    state: !known || feed.isPending ? 'loading' as const : feed.isError && !feed.data ? 'error' as const : 'done' as const,
    message: feed.error instanceof Error ? feed.error.message : 'The feed did not load.',
    hasMore: Boolean(hasNextPage),
    loadingMore: isFetchingNextPage,
    moreFailed: isFetchNextPageError,
    loadMore,
    retryMore: () => void fetchNextPage(),
    /** Asks again from the top, after a failure. */
    reload: () => void feed.refetch(),
    hasNew: newer !== null,
    applyNew,
  };
}
