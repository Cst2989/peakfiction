'use client';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';
import { useAppData } from './AppData';
import { ApiError } from './client';
import type { Status } from '../components/Status/status';
import type { LibraryFacts, LibraryItem, LibraryPage, ListSummary, Viewer } from './types';

type Page = LibraryPage & { person?: Viewer; lists?: ListSummary[] };

// The library version the cached pages were read under, as in the feed.
let readUnder = 0;

/**
 * A library a page at a time: the signed-in person's own (`me`), or someone's public one by handle.
 * Only what is on screen is fetched; the rest comes as the reader scrolls. Pages are kept while
 * the reader is elsewhere, so coming back is instant, and are refreshed after the library changes.
 */
export function useLibrary(who: 'me' | { handle: string }, status: Status | null, enabled = true) {
  const { client, viewer, libraryVersion } = useAppData();
  const queries = useQueryClient();
  const handle = who === 'me' ? null : who.handle;
  // Not keyed by who is signed in: it is asked for before we know, and everything is cleared at sign-out.
  const owner = handle === null ? 'me' : `@${handle.toLowerCase()}`;
  const key = useMemo(() => ['library', owner, status ?? 'all'] as const, [owner, status]);

  useEffect(() => {
    if (libraryVersion === readUnder) return;
    readUnder = libraryVersion;
    void queries.invalidateQueries({ queryKey: ['library'] });
  }, [libraryVersion, queries]);

  const found = useInfiniteQuery({
    queryKey: key,
    enabled: enabled && (handle !== null || viewer !== null),
    initialPageParam: 0,
    queryFn: ({ pageParam }): Promise<Page> => (handle === null ? client.libraryPage({ status, offset: pageParam }) : client.person(handle, { status, offset: pageParam })),
    getNextPageParam: (last) => last.next ?? undefined,
    staleTime: 60_000,
    gcTime: 15 * 60_000,
    refetchOnWindowFocus: false,
    retry: (count, error) => count < 1 && !(error instanceof ApiError && error.status < 500),
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = found;
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);

  const pages = found.data?.pages;
  const items = useMemo<LibraryItem[]>(() => {
    // A title that moved between two reads can come twice: the first one wins.
    const seen = new Set<number>();
    return (pages ?? []).flatMap((p) => p.items).filter((i) => (seen.has(i.title.id) ? false : (seen.add(i.title.id), true)));
  }, [pages]);
  // The newest page read carries the freshest counts.
  const newest = pages?.[pages.length - 1];
  const facts: LibraryFacts | null = newest?.facts ?? null;
  const failed = found.isError && !found.data;
  return {
    state: failed ? 'error' as const : found.data ? 'done' as const : 'loading' as const,
    signedOut: found.error instanceof ApiError && found.error.status === 401,
    notFound: found.error instanceof ApiError && found.error.status === 404,
    message: found.error instanceof ApiError ? found.error.message : 'Something went wrong. Try again.',
    items,
    facts,
    person: pages?.[0]?.person ?? null,
    lists: pages?.[0]?.lists ?? [],
    hasMore: Boolean(hasNextPage),
    loadingMore: isFetchingNextPage,
    moreFailed: isFetchNextPageError,
    loadMore,
    retryMore: () => void fetchNextPage(),
    reload: () => void found.refetch(),
  };
}
