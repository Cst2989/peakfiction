'use client';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { ChallengeSummary } from '../../components/Challenge/Challenge';
import { ErrorPanel } from '../../components/ErrorPanel/ErrorPanel';
import { EmptyState } from '../../components/EmptyState/EmptyState';
import { FeedItem } from '../../components/FeedItem/FeedItem';
import { FeedListItem } from '../../components/FeedItem/FeedListItem';
import { NewsRow } from '../../components/NewsRow/NewsRow';
import { FeedList } from '../../components/FeedList/FeedList';
import { LibraryRow } from '../../components/LibraryRow/LibraryRow';
import { GridTeaser } from '../../components/GridTeaser/GridTeaser';
import { Page } from '../../components/Page/Page';
import { Panel } from '../../components/Panel/Panel';
import { PickRow } from '../../components/PickRow/PickRow';
import { RankRow } from '../../components/RankRow/RankRow';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { Tabs } from '../../components/Tabs/Tabs';
import { useAppData, useLoad } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { mixIn, rowKey } from '../../data/mixIn';
import { useFeed } from '../../data/useFeed';
import type { FeedScope } from '../../data/useFeed';
import { activityVerb, ago, listHref, profileHref, titleHref, titleMeta, unitOf } from '../../data/format';
import type { Activity, FeedList as ListInFeed, LibraryItem, NewsItem } from '../../data/types';
import { useBreakpoint } from '../../engine/useBreakpoint';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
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
    <Section title="In progress" action={{ label: 'See more', href: '/my-fiction?status=inProgress' }}>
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

const NEWS_SHOWN = 4;

/** News about what the reader follows: new chapters, anime that started. Nothing is drawn when there is none. */
function ForYou() {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  const loaded = useLoad(() => (viewer ? client.news() : Promise.resolve<NewsItem[]>([])), [viewer?.did ?? null, libraryVersion], `news:${viewer?.did ?? ''}`);
  const [all, setAll] = useState(false);
  if (loaded.state !== 'done' || loaded.data.length === 0) return null;
  const items = all ? loaded.data : loaded.data.slice(0, NEWS_SHOWN);
  return (
    <Section title="For you">
      <Box as="ul" style={s.list} testID="home-news">
        {items.map((item, i) => <NewsRow key={`${item.kind}-${item.title.id}`} item={item} last={i === items.length - 1} />)}
      </Box>
      {loaded.data.length > NEWS_SHOWN && !all ? <Box style={s.more}><Button size="sm" variant="secondary" onPress={() => setAll(true)} testID="home-news-more">{`Show all ${loaded.data.length}`}</Button></Box> : null}
    </Section>
  );
}

type FeedFilter = 'all' | 'anime' | 'manga';
const FEED_SCOPES: ReadonlyArray<{ key: FeedScope; label: string }> = [{ key: 'everyone', label: 'Everyone' }, { key: 'following', label: 'Following' }];
// What the reader last chose, so the feed they come back to is the one they left.
const lastPick: { filter: FeedFilter; scope: FeedScope } = { filter: 'all', scope: 'everyone' };
const FEED_FILTERS: ReadonlyArray<{ key: FeedFilter; label: string }> = [{ key: 'all', label: 'All' }, { key: 'anime', label: 'Anime' }, { key: 'manga', label: 'Manga' }];

/** How many picks of each kind the start block shows. */
const STARTER_PICKS = 3;

/**
 * What Home leads with when there is little to show: a new account, or a quiet feed.
 * Bringing a library over comes first, since it fills every other part of the app at once; then a few titles to begin with.
 */
function Starter({ have }: { have: boolean }) {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  const who = viewer ? viewer.did : 'nobody';
  // The same keys Discover uses, so going there afterwards costs no second request.
  const anime = useLoad(() => client.recommend({ media: 'anime', genre: null, finished: false }, libraryVersion || undefined), [who, libraryVersion], `recommend:${who}:anime::false`);
  const manga = useLoad(() => client.recommend({ media: 'manga', genre: null, finished: false }, libraryVersion || undefined), [who, libraryVersion], `recommend:${who}:manga::false`);
  const loading = anime.state === 'loading' || manga.state === 'loading';
  const picks = [...(anime.state === 'done' ? anime.data.picks.slice(0, STARTER_PICKS) : []), ...(manga.state === 'done' ? manga.data.picks.slice(0, STARTER_PICKS) : [])];
  return (
    <Section title={have ? 'While it is quiet' : 'Start here'}>
      <Box style={s.starter} testID="home-starter">
        <Text as="h3" style={s.starterTitle}>{have ? 'Bring over the rest of what you track' : 'Bring over what you already track'}</Text>
        <Text as="p" style={s.note}>Import your list from MyAnimeList, AniList or Kitsu, or what you watched on Crunchyroll or Netflix. Your library, your progress and your picks in Discover fill in at once.</Text>
        <Box style={s.starterActions}>
          <Button size="sm" icon="import" href="/more" testID="starter-import">Import a list</Button>
          <Button size="sm" variant="secondary" href="/import/crunchyroll" testID="starter-crunchyroll">From Crunchyroll or Netflix</Button>
          <Button size="sm" variant="secondary" icon="search" href="/search" testID="starter-search">Find a title</Button>
        </Box>
      </Box>
      {loading ? <Skeleton kind="rows" count={3} cover="feed" label="Finding titles to start with" testID="starter-loading" /> : null}
      {!loading && picks.length > 0 ? (
        <>
          <Text as="h3" style={s.starterTitle}>{have ? 'Picked for you' : 'Or start with one of these'}</Text>
          <Box as="ul" style={s.list} testID="starter-picks">
            {picks.map((pick, i) => <PickRow key={pick.title.id} pick={pick} show="about" last={i === picks.length - 1} />)}
          </Box>
          <Box style={s.starterActions}>
            <Button size="sm" variant="secondary" href="/discover" testID="starter-more">Show more</Button>
          </Box>
        </>
      ) : null}
    </Section>
  );
}

const POINTS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Yours to keep', body: 'Your entries, scores and reviews are records in your own Bluesky account. Leave any time and they go with you.' },
  { title: 'Find what is next', body: 'Pick nine titles you love and get one to try. See what airs this season and what the people you follow are watching.' },
  { title: 'Bring your list', body: 'Import from MyAnimeList, AniList, Kitsu, Crunchyroll or Netflix. It takes a few minutes.' },
  { title: 'Free and open', body: 'No ads and no tracking. The code is public, and ideas are welcome.' },
];

/** What a visitor who is not signed in reads first: what this is, why it is different, and the way in. */
function Landing() {
  const s = useStyles(styles);
  return (
    <Box as="section" style={s.landing} testID="home-landing">
      <Box style={s.landingLead}>
        <Text as="h2" style={s.landingTitle}>Track the anime and manga you love. Keep the list yours.</Text>
        <Text as="p" style={s.landingBody}>Peak Fiction keeps what you watch and read: where you are, what you scored, what you thought. It is built on AT Protocol, the network behind Bluesky, so your library is saved in your account and not locked in ours.</Text>
        <Box style={s.starterActions}>
          <Button size="sm" href="/more" testID="home-sign-in">Sign in with Bluesky</Button>
          <Button size="sm" variant="secondary" href="/discover" testID="home-browse">Browse the catalog</Button>
          <Button size="sm" variant="secondary" href="/about" testID="home-about">How it works</Button>
        </Box>
      </Box>
      <Box as="ul" style={s.points}>
        {POINTS.map((p) => (
          <Box as="li" key={p.title} style={s.point}>
            <Text as="h3" style={s.pointTitle}>{p.title}</Text>
            <Text as="p" style={s.note}>{p.body}</Text>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

export function HomeScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  // Wide screens have room for bigger covers in the feed.
  const breakpoint = useBreakpoint();
  const wide = breakpoint === 'lg';
  const [filter, setFilter] = useState<FeedFilter>(lastPick.filter);
  const [scope, setScope] = useState<FeedScope>(lastPick.scope);
  const fresh = libraryVersion || undefined;
  // Only the five in progress, and the count of everything: not the whole library.
  // Asked for at the same time as "who is signed in", not after it; signed out, it is simply empty.
  const library = useLoad(
    () => (viewer === null ? Promise.resolve(null) : client.libraryPage({ status: 'inProgress', limit: 5 }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    })),
    [viewer === null, libraryVersion],
    'library-home',
  );
  const pickScope = (next: FeedScope) => { lastPick.scope = next; setScope(next); };
  const pickFilter = (next: FeedFilter) => { lastPick.filter = next; setFilter(next); };
  const feed = useFeed({ media: filter === 'all' ? undefined : filter, scope: viewer ? scope : 'everyone' });
  // Public lists people made lately sit in the feed by date. Not under Anime or Manga: a list can hold both.
  const listScope = viewer ? (scope === 'following' ? 'following' as const : 'ranked' as const) : undefined;
  const lists = useLoad(() => (viewer === undefined || filter !== 'all' ? Promise.resolve<ListInFeed[]>([]) : client.feedLists(listScope)), [viewer === undefined ? 'unknown' : viewer?.did ?? 'nobody', listScope, filter, libraryVersion]);
  const feedItems = useMemo(() => mixIn(feed.items, lists.state === 'done' ? lists.data : [], feed.hasMore), [feed.items, lists, feed.hasMore]);
  // New activity is swapped in only while the reader is at the top, so nothing moves under them.
  const [atTop, setAtTop] = useState(true);
  const { hasNew, applyNew } = feed;
  useEffect(() => {
    if (hasNew && atTop) applyNew();
  }, [hasNew, atTop, applyNew]);
  const discover = useLoad(() => client.discover(fresh), [libraryVersion], 'discover');
  const inProgress = library.state === 'done' && library.data ? library.data.items : [];
  const owned = library.state === 'done' && library.data ? library.data.facts.total : 0;
  const season = discover.state === 'done' ? discover.data.season : null;
  const mostAdded = discover.state === 'done' && discover.data.popular.length >= 3 ? discover.data.popular.map((p) => p.title) : [];
  const peak = discover.state === 'done' ? discover.data.peak : [];
  const emptyLibrary = viewer && library.state === 'done' && library.data !== null && owned === 0;
  const filterWord = filter === 'anime' ? 'anime' : filter === 'manga' ? 'manga' : '';

  // Never blank: until we know who is here and what they have, a skeleton holds the place.
  const yours = viewer !== null && owned > 0 ? (
    <InProgress items={inProgress} />
  ) : viewer === undefined || (viewer && library.state === 'loading') ? (
    <Section title="In progress"><Skeleton kind="rows" count={3} cover="sm" label="Loading your library" testID="yours-loading" /></Section>
  ) : emptyLibrary ? null : viewer ? (
    <InProgress items={inProgress} />
  ) : null;

  return (
    <Page testID="screen-home" topInset={topInset}>
      <Box style={s.brand}>
        <Text as="h1" style={s.brandText}>Peak Fiction</Text>
      </Box>
      {viewer === null ? <Landing /> : null}
      <Box style={s.columns}>
        {/* News leads on a phone, where the columns stack. On wide screens it heads the middle column. */}
        <Box style={s.rail}>{emptyLibrary && !wide ? <Starter have={false} /> : null}{viewer && !wide ? <ForYou /> : null}{yours}<GridTeaser stacked testID="home-grid-teaser" /><ChallengeSummary /></Box>

        <Box style={s.main}>
          {emptyLibrary && wide ? <Starter have={false} /> : null}
          {viewer && wide ? <ForYou /> : null}
          <Section title={viewer && scope === 'following' ? 'From people you follow' : 'Latest from everyone'}>
            <Box style={s.feedPicks}>
              <Tabs items={FEED_FILTERS} selected={filter} onSelect={pickFilter} label="Show anime, manga or both" />
              {viewer ? <Tabs items={FEED_SCOPES} selected={scope} onSelect={pickScope} label="Show everyone, or only people you follow on Bluesky" /> : null}
            </Box>
            {feed.state === 'loading' ? <Skeleton kind="feed" count={4} cover={wide ? 'md' : 'feed'} label="Loading the latest activity" testID="feed-loading" /> : null}
            {feed.state === 'error' ? <Box style={s.empty}><ErrorPanel title="The feed did not load" message={feed.message} onRetry={feed.reload} testID="feed-error" /></Box> : null}
            {feed.state === 'done' && feedItems.length === 0 ? (
              <Box style={s.empty}>{viewer && scope === 'following'
                ? <EmptyState testID="feed-empty-following" title="Nobody you follow is here yet" body="This shows what the people you follow on Bluesky watch and read. When one of them joins Peak Fiction, they show up here, and first in the feed for everyone." />
                : filter === 'all'
                  ? <EmptyState testID="feed-empty" title="No activity yet" body="When someone adds, finishes or reviews a title, it shows up here. Yours can be the first." />
                  : <Text as="p" style={s.note} testID="feed-empty-filter">{`Nobody has added any ${filterWord} yet.`}</Text>}</Box>
            ) : null}
            {/* Not before the screen width is known: rows drawn at the wrong size would throw off where the reader was. */}
            {feed.state === 'done' && feedItems.length > 0 && breakpoint !== null ? (
              <FeedList
                key={feed.id}
                restoreKey={feed.id}
                items={feedItems}
                keyOf={rowKey}
                estimate={wide ? 260 : 200}
                onEnd={feed.loadMore}
                onAtTop={setAtTop}
                label="Activity"
                testID="home-feed"
                render={(r, i) => (r.kind === 'list' ? (
                  <FeedListItem
                    id={rowKey(r)}
                    who={r.l.owner.handle ?? 'someone'}
                    avatar={r.l.owner.avatarUrl}
                    when={ago(r.l.list.updatedAt)}
                    name={r.l.list.name}
                    count={r.l.list.count}
                    description={r.l.list.description}
                    covers={r.l.list.covers}
                    href={listHref(r.l.owner, r.l.list.rkey)}
                    whoHref={profileHref(r.l.owner)}
                    following={r.l.following && scope !== 'following'}
                    last={i === feedItems.length - 1 && !feed.hasMore}
                  />
                ) : (
                  <FeedItem
                    row
                    id={`${r.a.actor.did}-${r.a.title.id}`}
                    who={r.a.actor.handle ?? 'someone'}
                    did={activityVerb(r.a.entry, r.a.title.media)}
                    when={ago(r.a.entry.updatedAt)}
                    title={r.a.title.title}
                    cover={r.a.title.cover}
                    avatar={r.a.actor.avatarUrl}
                    nativeTitle={r.a.title.nativeTitle ?? undefined}
                    meta={titleMeta(r.a.title)}
                    // A chapter read or an episode watched is the whole news: the score and review were not touched.
                    score={r.a.entry.change === 'progress' ? undefined : r.a.entry.score ?? undefined}
                    excerpt={r.a.entry.change === 'progress' ? undefined : r.a.entry.review ?? undefined}
                    href={titleHref(r.a.title.id)}
                    whoHref={profileHref(r.a.actor)}
                    following={r.a.following && scope !== 'following'}
                    // Adding happens on the title's page, where you choose the status.
                    inLibrary
                    large={wide}
                    last={i === feedItems.length - 1 && !feed.hasMore}
                  />
                ))}
              />
            ) : null}
            {feed.loadingMore ? <Skeleton kind="feed" count={2} cover={wide ? 'md' : 'feed'} label="Loading more" testID="feed-more-loading" /> : null}
            {feed.moreFailed ? (
              <Box style={s.more}>
                <Text as="p" style={s.note}>More did not load.</Text>
                <Button size="sm" variant="secondary" onPress={feed.retryMore} testID="feed-retry">Try again</Button>
              </Box>
            ) : null}
            {feed.state === 'done' && feedItems.length > 20 && !feed.hasMore ? <Text as="p" style={s.note} testID="feed-done">That is everything so far.</Text> : null}
          </Section>
          {/* A quiet feed is the moment to offer something to do instead. */}
          {viewer && !emptyLibrary && feed.state === 'done' && feedItems.length === 0 && filter === 'all' ? <Starter have /> : null}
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
          {viewer && !emptyLibrary && library.state === 'done' && library.data !== null && owned < 20 ? (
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
