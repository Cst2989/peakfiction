'use client';
import { useRef, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { ChallengeSummary } from '../../components/Challenge/Challenge';
import { EmptyState } from '../../components/EmptyState/EmptyState';
import { FeedItem } from '../../components/FeedItem/FeedItem';
import { LibraryRow } from '../../components/LibraryRow/LibraryRow';
import { Page } from '../../components/Page/Page';
import { Panel } from '../../components/Panel/Panel';
import { RankRow } from '../../components/RankRow/RankRow';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { Tabs } from '../../components/Tabs/Tabs';
import { useAppData, useLoad, useMyLibrary } from '../../data/AppData';
import { activityVerb, ago, profileHref, titleHref, titleMeta, unitOf } from '../../data/format';
import type { Activity, LibraryItem } from '../../data/types';
import { useBreakpoint } from '../../engine/useBreakpoint';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { EndReached } from '../../primitives/EndReached';
import { Text } from '../../primitives/Text';
import { styles } from './HomeScreen.styles';

/** What you are in the middle of, with one tap to count the next episode or chapter. */
function InProgress({ items }: { items: LibraryItem[] }) {
  const s = useStyles(styles);
  const { client, libraryChanged } = useAppData();
  const [busy, setBusy] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const advance = ({ title, entry }: LibraryItem) => {
    const progress = entry.progress + 1;
    setBusy(title.id);
    setProblem(null);
    // Reaching the last one finishes the title.
    const status = title.total !== null && title.totalFinal && progress >= title.total ? 'completed' : 'inProgress';
    client.saveEntry(title.id, { status, progress, score: entry.score, review: entry.review }).then(
      () => libraryChanged(),
      () => setProblem('That did not save. Try again.'),
    ).finally(() => setBusy(null));
  };
  return (
    <Section title="In progress" action={{ label: 'My Fiction', href: '/my-fiction' }}>
      {items.length === 0 ? (
        <Text as="p" style={s.note}>Nothing under way right now. Pick something from your list, or find a new title in Search.</Text>
      ) : (
        <Box as="ul" style={s.list} testID="home-in-progress">
          {items.map((item, i) => (
            <LibraryRow
              key={item.title.id}
              id={String(item.title.id)}
              title={item.title.title}
              cover={item.title.cover}
              unit={unitOf(item.title.media)}
              progress={item.entry.progress}
              // A title with no known length never fills its bar.
              total={item.title.total ?? Math.max(item.entry.progress * 2, 12)}
              ongoing={item.title.total !== null && !item.title.totalFinal}
              onAdvance={() => advance(item)}
              busy={busy === item.title.id}
              href={titleHref(item.title.id)}
              last={i === items.length - 1}
            />
          ))}
        </Box>
      )}
      {problem ? <Text style={s.note} live="assertive">{problem}</Text> : null}
    </Section>
  );
}

type FeedFilter = 'all' | 'anime' | 'manga';
const FEED_FILTERS: ReadonlyArray<{ key: FeedFilter; label: string }> = [{ key: 'all', label: 'All' }, { key: 'anime', label: 'Anime' }, { key: 'manga', label: 'Manga' }];

export function HomeScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  // Wide screens have room for bigger covers in the feed.
  const wide = useBreakpoint() === 'lg';
  const [filter, setFilter] = useState<FeedFilter>('all');
  const fresh = libraryVersion || undefined;
  const library = useMyLibrary();
  const feed = useLoad(() => client.feed({ media: filter === 'all' ? undefined : filter, fresh }), [libraryVersion], `feed:${filter}`);
  // Pages after the first, for the filter and library state they were loaded under.
  const feedKey = `${filter}:${libraryVersion}`;
  const [older, setOlder] = useState<{ key: string; items: Activity[]; next: string | null; failed: boolean } | null>(null);
  const loadingMore = useRef<string | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const extra = older?.key === feedKey ? older : null;
  const firstItems = feed.state === 'done' ? feed.data.items : [];
  const seenIds = new Set(firstItems.map((a) => `${a.actor.did}-${a.title.id}`));
  const feedItems = [...firstItems, ...(extra?.items ?? []).filter((a) => !seenIds.has(`${a.actor.did}-${a.title.id}`))];
  const nextPage = feed.state === 'done' ? (extra ? extra.next : feed.data.next) : null;
  const loadMore = () => {
    if (!nextPage || loadingMore.current !== null || extra?.failed) return;
    loadingMore.current = feedKey;
    setMoreBusy(true);
    const key = feedKey;
    const had = extra?.items ?? [];
    client.feed({ media: filter === 'all' ? undefined : filter, before: nextPage }).then(
      (page) => setOlder({ key, items: [...had, ...page.items], next: page.next, failed: false }),
      () => setOlder({ key, items: had, next: nextPage, failed: true }),
    ).finally(() => { loadingMore.current = null; setMoreBusy(false); });
  };
  const discover = useLoad(() => client.discover(fresh), [libraryVersion], 'discover');
  const mine = library.state === 'done' ? library.data : [];
  const inProgress = mine.filter((i) => i.entry.status === 'inProgress').slice(0, 5);
  const season = discover.state === 'done' ? discover.data.season : null;
  const mostAdded = discover.state === 'done' && discover.data.popular.length >= 3 ? discover.data.popular.map((p) => p.title) : [];
  const peak = discover.state === 'done' ? discover.data.peak : [];
  const emptyLibrary = viewer && library.state === 'done' && mine.length === 0;
  const filterWord = filter === 'anime' ? 'anime' : filter === 'manga' ? 'manga' : '';

  // Never blank: until we know who is here and what they have, a skeleton holds the place.
  const yours = viewer !== null && mine.length > 0 ? (
    <InProgress items={inProgress} />
  ) : viewer === undefined || (viewer && library.state === 'loading') ? (
    <Section title="In progress"><Skeleton kind="rows" count={3} cover="sm" label="Loading your library" testID="yours-loading" /></Section>
  ) : emptyLibrary ? (
    <EmptyState
      testID="home-empty-library"
      title="Start your library"
      body="Add what you are watching and reading. Everything you add is saved to your own account."
      actions={<>
        <Button size="sm" icon="search" href="/search">Find a title</Button>
        <Button size="sm" variant="secondary" icon="import" href="/more">Import a list</Button>
      </>}
    />
  ) : viewer ? (
    <InProgress items={inProgress} />
  ) : viewer === null ? (
    <Panel
      title="Track anime and manga"
      body="Keep a library of what you watch and read, with your scores and reviews. It is saved to your own account, so it stays yours."
      action={<Button size="sm" href="/more" testID="home-sign-in">Sign in</Button>}
    />
  ) : null;

  return (
    <Page testID="screen-home" topInset={topInset}>
      <Box style={s.brand}>
        <Text as="h1" style={s.brandText}>Peak Fiction</Text>
      </Box>
      <Box style={s.columns}>
        <Box style={s.rail}>{yours}<ChallengeSummary /></Box>

        <Box style={s.main}>
          <Section title="Latest from everyone">
            <Tabs items={FEED_FILTERS} selected={filter} onSelect={setFilter} label="Show anime, manga or both" />
            {feed.state === 'loading' ? <Skeleton kind="feed" count={4} cover={wide ? 'md' : 'feed'} label="Loading the latest activity" testID="feed-loading" /> : null}
            {feed.state === 'error' ? <Text as="p" style={s.note}>{feed.message}</Text> : null}
            {feed.state === 'done' && feedItems.length === 0 ? (
              filter === 'all'
                ? <EmptyState testID="feed-empty" title="No activity yet" body="When someone adds, finishes or reviews a title, it shows up here. Yours can be the first." />
                : <Text as="p" style={s.note} testID="feed-empty-filter">{`Nobody has added any ${filterWord} yet.`}</Text>
            ) : null}
            {feed.state === 'done' && feedItems.length > 0 ? (
              <Box as="ul" style={s.list} testID="home-feed">
                {feedItems.map((a, i) => (
                  <FeedItem
                    key={`${a.actor.did}-${a.title.id}`}
                    id={`${a.actor.did}-${a.title.id}`}
                    who={a.actor.handle ?? 'someone'}
                    did={activityVerb(a.entry.status, a.title.media)}
                    when={ago(a.entry.updatedAt)}
                    title={a.title.title}
                    cover={a.title.cover}
                    avatar={a.actor.avatarUrl}
                    nativeTitle={a.title.nativeTitle ?? undefined}
                    meta={titleMeta(a.title)}
                    score={a.entry.score ?? undefined}
                    excerpt={a.entry.review ?? undefined}
                    href={titleHref(a.title.id)}
                    whoHref={profileHref(a.actor)}
                    // Adding happens on the title's page, where you choose the status.
                    inLibrary
                    large={wide}
                    last={i === feedItems.length - 1 && !nextPage}
                  />
                ))}
              </Box>
            ) : null}
            {moreBusy ? <Skeleton kind="feed" count={2} cover={wide ? 'md' : 'feed'} label="Loading more" testID="feed-more-loading" /> : null}
            {extra?.failed ? (
              <Box style={s.more}>
                <Text as="p" style={s.note}>More did not load.</Text>
                <Button size="sm" variant="secondary" onPress={() => setOlder({ ...extra, failed: false })} testID="feed-retry">Try again</Button>
              </Box>
            ) : null}
            {nextPage && !moreBusy && !extra?.failed ? <EndReached key={`${feedKey}:${feedItems.length}`} onReach={loadMore} testID="feed-end" /> : null}
            {feed.state === 'done' && feedItems.length > 20 && !nextPage ? <Text as="p" style={s.note} testID="feed-done">That is everything so far.</Text> : null}
          </Section>
        </Box>

        <Box style={s.rail}>
          {discover.state === 'loading' ? (
            <Section title="Airing this season"><Skeleton kind="rows" count={6} label="Loading this season" testID="season-loading" /></Section>
          ) : null}
          {season && season.titles.length > 0 ? (
            <Section title={`Airing in ${season.label}`} action={{ label: 'Discover', href: '/discover' }}>
              <Box as="ul" style={s.list} testID="home-season">
                {season.titles.slice(0, 8).map((t, i) => <RankRow key={t.id} rank={i + 1} title={t.title} cover={t.cover} meta={titleMeta(t)} href={titleHref(t.id)} />)}
              </Box>
            </Section>
          ) : null}
          {mostAdded.length > 0 ? (
            <Section title="Most added" action={{ label: 'Discover', href: '/discover' }}>
              <Box as="ul" style={s.list}>
                {mostAdded.slice(0, 6).map((t, i) => <RankRow key={t.id} rank={i + 1} title={t.title} cover={t.cover} meta={titleMeta(t)} href={titleHref(t.id)} />)}
              </Box>
            </Section>
          ) : null}
          {peak.length > 0 ? (
            <Section title="Most rated Peak" action={{ label: 'Discover', href: '/discover' }}>
              <Box as="ul" style={s.list} testID="home-peak">
                {peak.slice(0, 10).map((p, i) => <RankRow key={p.title.id} rank={i + 1} title={p.title.title} cover={p.title.cover} meta={`${titleMeta(p.title)} · ${p.readers} ${p.readers === 1 ? 'person' : 'people'}`} href={titleHref(p.title.id)} />)}
              </Box>
            </Section>
          ) : null}
          {viewer && !emptyLibrary && library.state === 'done' && mine.length < 20 ? (
            <Panel
              title="Bring your list"
              body="Import your list from AniList, Kitsu or MyAnimeList. Every entry is saved to your own account, not ours."
              action={<Button size="sm" variant="secondary" icon="import" href="/more">Import a list</Button>}
            />
          ) : null}
        </Box>
      </Box>
    </Page>
  );
}
