'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Page } from '../../components/Page/Page';
import { Poster, PosterGrid } from '../../components/Poster/Poster';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { Tabs } from '../../components/Tabs/Tabs';
import { useAppData } from '../../data/AppData';
import { titleHref, titleMeta } from '../../data/format';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { EndReached } from '../../primitives/EndReached';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './BrowseScreen.styles';

type Media = 'anime' | 'manga';
const count = (n: number): string => n.toLocaleString('en');
const proper = (text: string): string => (text === text.toLowerCase() ? text.replace(/(^|[\s-])\p{L}/gu, (m) => m.toUpperCase()) : text);

/**
 * Everything that shares a tag, or was made by one person or studio, the most widely known
 * first. Reached from the chips on a title's page.
 */
function BrowsePage({ by, value, topInset, onBack }: { by: 'tag' | 'creator'; value: string; topInset?: number; /** Phone app: shows a Back button. */ onBack?: () => void }) {
  const s = useStyles(styles);
  const { client } = useAppData();
  const [picked, setPicked] = useState<Media | null>(null);
  const what = by === 'tag' ? { tag: value } : { creator: value };
  // Until the reader picks, show whichever kind there is more of. Manga is asked for first: most tags and people are there.
  const first = useInfiniteQuery({
    queryKey: ['browse', by, value.toLowerCase(), 'manga'],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => client.browse(what, { media: 'manga', offset: pageParam }),
    getNextPageParam: (last) => last.next ?? undefined,
    staleTime: 10 * 60_000,
  });
  const counts = first.data?.pages[0]?.counts;
  const media: Media = picked ?? (counts && counts.anime > counts.manga ? 'anime' : 'manga');
  const anime = useInfiniteQuery({
    queryKey: ['browse', by, value.toLowerCase(), 'anime'],
    enabled: media === 'anime',
    initialPageParam: 0,
    queryFn: ({ pageParam }) => client.browse(what, { media: 'anime', offset: pageParam }),
    getNextPageParam: (last) => last.next ?? undefined,
    staleTime: 10 * 60_000,
  });
  const shown = media === 'anime' ? anime : first;
  const items = (shown.data?.pages ?? []).flatMap((p) => p.items);
  const name = proper(first.data?.pages[0]?.name ?? value);
  const total = counts ? counts.anime + counts.manga : 0;
  const tabs = counts ? ([['anime', 'Anime'], ['manga', 'Manga']] as const).filter(([k]) => counts[k] > 0).map(([key, label]) => ({ key, label, count: counts[key] })) : [];
  return (
    <Page testID="screen-browse" topInset={topInset}>
      <Box style={s.back}>
        {onBack
          ? <Button variant="ghost" size="sm" onPress={onBack} testID="back">Back</Button>
          : <Button variant="ghost" size="sm" href="/discover" testID="back-discover">Discover</Button>}
      </Box>
      <Box style={s.head}>
        <Text style={s.kind}>{by === 'tag' ? 'Tag' : 'Made by'}</Text>
        <Text as="h1" style={s.name} testID="browse-name">{name}</Text>
        {counts ? <Text style={s.summary} testID="browse-count">{total === 0 ? 'No titles' : `${count(total)} ${total === 1 ? 'title' : 'titles'}, the best known first`}</Text> : null}
      </Box>
      <Box style={s.body}>
        {tabs.length > 1 ? <Tabs items={tabs} selected={media} onSelect={setPicked} label="Show anime or manga" /> : null}
        {first.isPending || (media === 'anime' && anime.isPending) ? <Skeleton kind="rows" count={6} cover="sm" label="Loading titles" testID="browse-loading" /> : null}
        {first.isError ? <Text as="p" style={s.note} testID="browse-error">This did not load. Try again in a moment.</Text> : null}
        {counts && total === 0 ? <Text as="p" style={s.note} testID="browse-empty">{by === 'tag' ? 'Nothing in the catalog has this tag.' : 'Nothing in the catalog is credited to this name.'}</Text> : null}
        {items.length > 0 ? (
          <PosterGrid testID="browse-items">
            {items.map((t) => <Poster key={t.id} title={t.title} meta={titleMeta(t)} cover={t.cover} href={titleHref(t.id)} />)}
          </PosterGrid>
        ) : null}
        {shown.isFetchingNextPage ? <Skeleton kind="rows" count={2} cover="sm" label="Loading more" testID="browse-more-loading" /> : null}
        {shown.isFetchNextPageError ? (
          <Box style={s.more}>
            <Text as="p" style={s.note}>More did not load.</Text>
            <Button size="sm" variant="secondary" onPress={() => void shown.fetchNextPage()} testID="browse-retry">Try again</Button>
          </Box>
        ) : null}
        {shown.hasNextPage && !shown.isFetchingNextPage && !shown.isFetchNextPageError ? <EndReached key={`${media}:${items.length}`} onReach={() => void shown.fetchNextPage()} testID="browse-end" /> : null}
      </Box>
    </Page>
  );
}

/** Only for someone signed in: everyone else gets the welcome page. */
export const BrowseScreen = signedInOnly(BrowsePage);
