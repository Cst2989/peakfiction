'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useAppData } from './AppData';

const KEY = ['unread'] as const;

/** How many notifications the signed-in person has not read. Checked on arrival, on coming back to the tab, and every few minutes. */
export function useUnread(): { unread: number; setUnread: (n: number) => void } {
  const { client, viewer } = useAppData();
  const queries = useQueryClient();
  const found = useQuery({
    queryKey: [...KEY, viewer?.did ?? ''],
    enabled: Boolean(viewer),
    queryFn: () => client.unread(),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
  const did = viewer?.did ?? '';
  const setUnread = useCallback((n: number) => queries.setQueryData([...KEY, did], n), [queries, did]);
  return { unread: viewer ? found.data ?? 0 : 0, setUnread };
}
