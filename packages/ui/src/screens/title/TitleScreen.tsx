'use client';
import { BackButton } from '../../components/BackButton/BackButton';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { Panel } from '../../components/Panel/Panel';
import { Poster, PosterGrid } from '../../components/Poster/Poster';
import { RatingBars } from '../../components/RatingBars/RatingBars';
import { ReviewItem } from '../../components/ReviewItem/ReviewItem';
import { Section } from '../../components/Section/Section';
import { ShareBar, SharePanel } from '../../components/ShareBar/ShareBar';
import { Tag, TagGroup } from '../../components/Tag/Tag';
import { useToast } from '../../components/Toast/Toast';
import { Avatar } from '../../components/Avatar/Avatar';
import { scoreWord } from '../../components/Score/Score';
import { StatusDot } from '../../components/Status/StatusChip';
import { STATUSES, statusWord } from '../../components/Status/status';
import type { Status } from '../../components/Status/status';
import { Stepper } from '../../components/Stepper/Stepper';
import { useAppData, useLoad } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { ago, listHref, profileHref, releaseWord, reviewHref, titleHref, titleMeta, creatorHref, tagHref } from '../../data/format';
import { shareTextOf } from '../review/ReviewScreen';
import type { Community, Entry, ListSummary, TitleDetail } from '../../data/types';
import { CommunitySkeleton, TitleSkeleton } from '../../components/Skeleton/TitleSkeleton';
import { useBreakpoint } from '../../engine/useBreakpoint';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { useNavigate } from '../../primitives/LinkProvider';
import { Text } from '../../primitives/Text';
import { styles } from './TitleScreen.styles';

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const SITES: Record<string, string> = { shikimori: 'Shikimori', myanimelist: 'MyAnimeList', anilist: 'AniList', kitsu: 'Kitsu', anidb: 'AniDB', mangabaka: 'MangaBaka', mangaupdates: 'MangaUpdates', 'anime-planet': 'Anime-Planet', ann: 'Anime News Network' };
const ROLES: Record<string, string> = { author: 'Story', artist: 'Art', studio: 'Studio', producer: 'Produced by' };

type Draft = { status: Status | null; progress: number; score: number | null; review: string };
const draftOf = (entry: Entry | null): Draft => ({ status: entry?.status ?? null, progress: entry?.progress ?? 0, score: entry?.score ?? null, review: entry?.review ?? '' });
const same = (a: Draft, b: Draft) => a.status === b.status && a.progress === b.progress && a.score === b.score && a.review.trim() === b.review.trim();

function Editor({ title, initial }: { title: TitleDetail; initial: Entry | null }) {
  const s = useStyles(styles);
  const { client, viewer, libraryChanged } = useAppData();
  const toast = useToast();
  const [saved, setSaved] = useState<Entry | null>(initial);
  const [draft, setDraft] = useState<Draft>(draftOf(initial));
  // There is no Save button: every change shows at once and is written to the account behind it.
  const [state, setState] = useState<{ kind: 'idle' | 'saving' | 'saved' } | { kind: 'error'; text: string }>({ kind: 'idle' });
  // The newest draft and the last copy the account holds, readable by a save that started earlier.
  const latest = useRef(draft);
  const held = useRef(saved);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef(false);
  const again = useRef(false);
  const alive = useRef(true);
  const unit = title.media === 'anime' ? 'Episode' : 'Chapter';
  const dirty = !same(draft, draftOf(saved));

  // One save at a time, always of the newest draft. A change made while one is on its way is sent after it.
  const flush = async (): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (running.current) {
      again.current = true;
      return;
    }
    const sent = latest.current;
    if (!sent.status || same(sent, draftOf(held.current))) return;
    running.current = true;
    if (alive.current) setState({ kind: 'saving' });
    const first = held.current === null;
    try {
      const entry = await client.saveEntry(title.id, { status: sent.status, progress: sent.progress, score: sent.score, review: sent.review.trim() || null });
      held.current = entry;
      libraryChanged();
      if (alive.current) {
        setSaved(entry);
        setState({ kind: 'saved' });
        if (first) toast('Added to My Fiction');
      }
    } catch (error) {
      again.current = false;
      // Back to what the account really holds. Words typed into the review are kept: losing them would be worse than a retry.
      const back = { ...draftOf(held.current), review: latest.current.review };
      latest.current = back;
      if (alive.current) {
        setDraft(back);
        setState({ kind: 'error', text: error instanceof ApiError ? error.message : 'That did not save, so it was put back.' });
      }
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        void flush();
      }
    }
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  // Leaving the page, or closing the tab, sends anything still waiting.
  useEffect(() => {
    alive.current = true;
    const send = () => {
      if (timer.current) void flushRef.current();
    };
    const web = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
    if (web) window.addEventListener('pagehide', send);
    return () => {
      if (web) window.removeEventListener('pagehide', send);
      alive.current = false;
      send();
    };
  }, []);

  const set = (patch: Partial<Draft>) => {
    const was = latest.current;
    const next = { ...was, ...patch };
    // Marking it completed means you reached the end.
    if (patch.status === 'completed' && title.total !== null) next.progress = title.totalFinal ? title.total : Math.max(was.progress, title.total);
    // The first step forward means you have started.
    if (patch.progress !== undefined && patch.progress > 0 && (was.status === null || was.status === 'planned')) next.status = 'inProgress';
    // Reaching the end finishes it, but only when the title itself has ended.
    if (patch.progress !== undefined && title.total !== null && title.totalFinal && patch.progress >= title.total) next.status = 'completed';
    latest.current = next;
    setDraft(next);
    if (!next.status) return;
    // A tap is sent at once, and taps made while it is on its way go together in the next save. Typing waits for a pause.
    if (patch.review === undefined) void flush();
    else {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flushRef.current(), 900);
    }
  };
  const remove = () => {
    const before = { entry: held.current, draft: latest.current };
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    held.current = null;
    latest.current = draftOf(null);
    setSaved(null);
    setDraft(latest.current);
    setState({ kind: 'idle' });
    client.removeEntry(title.id).then(
      () => {
        libraryChanged();
        toast('Removed from My Fiction');
      },
      (error: unknown) => {
        held.current = before.entry;
        latest.current = before.draft;
        if (!alive.current) return;
        setSaved(before.entry);
        setDraft(before.draft);
        setState({ kind: 'error', text: error instanceof ApiError ? error.message : 'That was not removed, so it was put back.' });
      },
    );
  };

  return (
    <Box style={s.main} testID="entry-editor">
      <Box style={s.group}>
        <Text as="h2" style={s.groupLabel}>Status</Text>
        <ChoiceGroup testID="status-picker">
          {STATUSES.map((status) => (
            <Choice key={status} selected={draft.status === status} onPress={() => set({ status })} before={draft.status === status ? null : <StatusDot status={status} />} testID={`status-${status}`}>
              {statusWord(status, title.media)}
            </Choice>
          ))}
        </ChoiceGroup>
      </Box>

      <Box style={s.group}>
        <Text as="h2" style={s.groupLabel}>Progress</Text>
        <Stepper value={draft.progress} total={title.total} totalFinal={title.totalFinal} unit={unit} onChange={(progress) => set({ progress })} testID="progress" />
      </Box>

      <Box style={s.group}>
        <Text as="h2" style={s.groupLabel}>Your score</Text>
        <ChoiceGroup testID="score-picker">
          {SCORES.map((n) => (
            <Choice key={n} shape="square" selected={draft.score === n} onPress={() => set({ score: draft.score === n ? null : n })} label={`${n} out of 10, ${scoreWord(n)}`} testID={`score-${n}`}>
              {String(n)}
            </Choice>
          ))}
        </ChoiceGroup>
        <Text style={s.hint} live="polite" testID="score-word">{draft.score ? `${draft.score} · ${scoreWord(draft.score)}` : 'No score. Tap a number, tap it again to clear.'}</Text>
      </Box>

      <Box style={s.group}>
        <Text as="h2" style={s.groupLabel}>Review</Text>
        <Field multiline value={draft.review} onChangeText={(review) => set({ review })} label="Your review" placeholder="What did you think? Optional." maxLength={5000} testID="review-input" />
        <Text style={s.hint}>Public. Other people here can read it.</Text>
      </Box>

      <Box style={s.group}>
        <Box style={s.actions}>
          {state.kind === 'error' ? <Text style={s.error} live="assertive" testID="entry-message">{state.text}</Text> : null}
          {state.kind === 'error' && dirty && draft.status ? <Button size="sm" variant="secondary" onPress={() => void flush()} testID="retry-entry">Try again</Button> : null}
          {state.kind !== 'error' ? (
            <Text style={s.saved} live="polite" testID="entry-message">
              {!draft.status ? 'Pick a status to add it to My Fiction.' : state.kind === 'saving' || dirty ? 'Saving…' : 'Saved to your account.'}
            </Text>
          ) : null}
          {saved ? <Button size="sm" variant="ghost" onPress={remove} testID="remove-entry">Remove</Button> : null}
        </Box>
        <Text style={s.hint} testID="entry-where">Changes save as you make them, to your own Bluesky account, not to ours. Your library is public, but nothing is posted to your Bluesky feed.</Text>
        <Box style={s.actions}><Button size="sm" variant="ghost" href="/more" testID="entry-where-more">Where this is stored</Button></Box>
      </Box>
      {saved && viewer && !dirty && (saved.score !== null || saved.review) ? (
        <Box style={s.group} testID="share-entry">
          <Text as="h2" style={s.groupLabel}>Tell people</Text>
          <ShareBar text={shareTextOf({ person: viewer, title, entry: saved }, true)} path={reviewHref(viewer, title.id)} testID="entry-share" />
          <Text style={s.hint}>Opens Bluesky with a post ready to send. The link shows a card with your score and review.</Text>
        </Box>
      ) : null}
    </Box>
  );
}

/** Your lists, each a switch: on means this title is on it. */
function ListsPicker({ title }: { title: TitleDetail }) {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion, libraryChanged } = useAppData();
  const loaded = useLoad(() => client.lists(title.id), [title.id, viewer?.did ?? null, libraryVersion], `lists:${viewer?.did ?? ''}:${title.id}`);
  const [local, setLocal] = useState<{ lists: ListSummary[]; holding: Set<string> } | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const lists = local?.lists ?? (loaded.state === 'done' ? loaded.data.lists : []);
  const holding = local?.holding ?? new Set(loaded.state === 'done' ? loaded.data.holding : []);
  const fail = (error: unknown) => setProblem(error instanceof ApiError ? error.message : 'That did not save. Try again.');
  const toggle = (rkey: string) => {
    const on = !holding.has(rkey);
    setBusy(rkey);
    setProblem(null);
    client.setOnList(rkey, title.id, on).then(() => {
      const next = new Set(holding);
      if (on) next.add(rkey); else next.delete(rkey);
      setLocal({ lists, holding: next });
      libraryChanged();
    }, fail).finally(() => setBusy(null));
  };
  const create = () => {
    if (name.trim() === '' || busy) return;
    setBusy('new');
    setProblem(null);
    client.createList({ name, titleIds: [title.id] }).then((made) => {
      setLocal({ lists: [{ rkey: made.rkey, name: made.name, description: made.description, hidden: made.hidden, count: made.items.length, covers: made.items.map((i) => i.cover).slice(0, 4), updatedAt: made.updatedAt }, ...lists], holding: new Set(holding).add(made.rkey) });
      setName('');
      libraryChanged();
    }, fail).finally(() => setBusy(null));
  };
  return (
    <Box style={s.group} testID="lists-picker">
      <Text as="h2" style={s.groupLabel}>Your lists</Text>
      {lists.length > 0 ? (
        <ChoiceGroup testID="lists-choices">
          {lists.map((l) => (
            <Choice key={l.rkey} selected={holding.has(l.rkey)} onPress={() => (busy ? undefined : toggle(l.rkey))} label={`${l.name}, ${holding.has(l.rkey) ? 'on this list, press to take off' : 'press to add'}`} testID={`on-list-${l.rkey}`}>
              {l.name}
            </Choice>
          ))}
        </ChoiceGroup>
      ) : <Text style={s.hint}>{loaded.state === 'loading' ? 'Loading your lists.' : 'You have no lists yet. Name one to start it with this title.'}</Text>}
      <Box style={s.newList}>
        <Box style={s.newListField}><Field value={name} onChangeText={setName} onSubmit={create} label="Name of a new list" placeholder="New list with this title" maxLength={100} testID="title-new-list" /></Box>
        <Button size="sm" variant="secondary" onPress={create} disabled={busy !== null || name.trim() === ''} testID="title-new-list-create">Create</Button>
      </Box>
      {viewer && lists.some((l) => holding.has(l.rkey)) ? (
        <Box style={s.actions}>{lists.filter((l) => holding.has(l.rkey)).slice(0, 3).map((l) => <Button key={l.rkey} size="sm" variant="ghost" href={listHref(viewer, l.rkey)}>{`Open ${l.name}`}</Button>)}</Box>
      ) : null}
      {problem ? <Text style={s.error} live="assertive" testID="lists-problem">{problem}</Text> : null}
    </Box>
  );
}

/** The short line under the title: the score everyone gave it, and how many people. */
function RatingLine({ community }: { community: Community }) {
  const s = useStyles(styles);
  if (community.people === 0) return <Text style={s.meta} testID="rating-line">Nobody has added this yet. Be the first.</Text>;
  const parts = [
    community.ratings > 0 ? `${community.ratings} ${community.ratings === 1 ? 'rating' : 'ratings'}` : 'No ratings yet',
    `${community.reviewCount} ${community.reviewCount === 1 ? 'review' : 'reviews'}`,
    `${community.people} ${community.people === 1 ? 'person has' : 'people have'} it`,
  ];
  return (
    <Box style={s.rating} testID="rating-line">
      {community.average !== null ? <Text style={s.average} label={`Average score ${community.average.toFixed(1)} out of 10`}>{community.average.toFixed(1)}</Text> : null}
      <Text style={s.ratingMeta}>{parts.join(' · ')}</Text>
    </Box>
  );
}

const RELATED_SHOWN = 6;

/** One row of related titles of one kind. Long rows start with the first few. */
function RelatedRow({ name, items, testID }: { name: string; items: TitleDetail['related']; testID: string }) {
  const s = useStyles(styles);
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  const shown = all ? items : items.slice(0, RELATED_SHOWN);
  return (
    <Box style={s.fact}>
      <Text style={s.factLabel}>{name}</Text>
      <PosterGrid testID={testID}>
        {shown.map(({ title: t, relation }) => (
          <Poster key={t.id} title={t.title} meta={relation ? `${relation} · ${titleMeta(t)}` : titleMeta(t)} cover={t.cover} href={titleHref(t.id)} />
        ))}
      </PosterGrid>
      {items.length > RELATED_SHOWN ? (
        <Box style={s.back}>
          <Button size="sm" variant="secondary" onPress={() => setAll((v) => !v)} testID={`${testID}-more`}>{all ? 'Show fewer' : `Show all ${items.length}`}</Button>
        </Box>
      ) : null}
    </Box>
  );
}

/** Sequels, prequels, side stories and the manga or anime version, so the reader can jump between them. */
function Related({ title }: { title: TitleDetail }) {
  const s = useStyles(styles);
  if (title.related.length === 0) return null;
  const anime = title.related.filter((r) => r.title.media === 'anime');
  const manga = title.related.filter((r) => r.title.media === 'manga');
  // The other medium first: it is the jump people most often want.
  const rows = title.media === 'anime'
    ? [<RelatedRow key="m" name="Manga" items={manga} testID="related-manga" />, <RelatedRow key="a" name="Anime" items={anime} testID="related-anime" />]
    : [<RelatedRow key="a" name="Anime" items={anime} testID="related-anime" />, <RelatedRow key="m" name="Manga" items={manga} testID="related-manga" />];
  return (
    <Section title="Related">
      <Box style={s.relatedRows} testID="title-related">{rows}</Box>
    </Section>
  );
}

/** What the title is about. Long ones start folded. */
function About({ title }: { title: TitleDetail }) {
  const s = useStyles(styles);
  const [open, setOpen] = useState(false);
  if (!title.description) return null;
  const long = title.description.length > 480 || title.description.split('\n').length > 7;
  return (
    <Box style={s.stack} testID="title-about">
      <Text as="p" style={s.about} numberOfLines={long && !open ? 6 : undefined}>{title.description}</Text>
      {long ? <Box style={s.back}><Button size="sm" variant="secondary" onPress={() => setOpen((v) => !v)} testID="about-more">{open ? 'Show less' : 'Show more'}</Button></Box> : null}
      {title.descriptionFrom ? <Text style={s.aboutFrom} testID="about-from">{`Description from ${title.descriptionFrom}`}</Text> : null}
    </Box>
  );
}

/** What other sites' users scored this title, from the open data we load. Not live: as fresh as the last data load. */
function ElsewhereSection({ title }: { title: TitleDetail }) {
  const s = useStyles(styles);
  const sites = title.ratings.filter((r) => SITES[r.site]).sort((a, b) => (SITES[a.site] ?? '').localeCompare(SITES[b.site] ?? ''));
  const combined = title.ratings.find((r) => r.site === 'combined');
  if (sites.length === 0 && !combined) return null;
  return (
    <Section title="Ratings on other sites">
      <Box style={s.stack}>
      <Box as="ul" style={s.elsewhere} testID="ratings-elsewhere">
        {combined ? (
          <Box as="li" style={s.elsewhereRow}>
            <Text style={s.elsewhereSite}>{sites.length > 0 ? 'All sites combined' : 'Average across other sites'}</Text>
            <Text style={s.elsewhereScore} label={`${combined.score.toFixed(1)} out of 10`}>{combined.score.toFixed(1)}</Text>
          </Box>
        ) : null}
        {sites.map((r) => (
          <Box as="li" key={r.site} style={s.elsewhereRow}>
            <Text style={s.elsewhereSite}>{SITES[r.site]}</Text>
            <Text style={s.elsewhereScore} label={`${r.score.toFixed(1)} out of 10`}>{r.score.toFixed(1)}</Text>
          </Box>
        ))}
      </Box>
      <Text style={s.hint}>{`Out of 10, converted from each site's own scale. From ${title.source.name}, updated when we reload its data.`}</Text>
      </Box>
    </Section>
  );
}

/** What everyone on Peak Fiction made of this title. */
function CommunitySection({ title, community }: { title: TitleDetail; community: Community }) {
  const s = useStyles(styles);
  const watching = title.media === 'anime' ? 'watching' : 'reading';
  const [only, setOnly] = useState<number | null>(null);
  const scores = [...new Set(community.reviews.flatMap((r) => (r.score ? [r.score] : [])))].sort((a, b) => b - a);
  const shown = only === null ? community.reviews : community.reviews.filter((r) => r.score === only);
  return (
    <Box style={s.community} testID="community">
      <Section title="Peak Fiction ratings">
        <Box style={s.stack}>
        {community.ratings === 0 ? (
          <Text as="p" style={s.note}>No ratings yet. Score it above and yours is the first.</Text>
        ) : (
          <Box style={s.ratings}>
            <Box style={s.ratingHead}>
              <Text style={s.averageBig}>{(community.average ?? 0).toFixed(1)}</Text>
              <Text style={s.ratingMeta}>{`out of 10 · ${community.ratings} ${community.ratings === 1 ? 'rating' : 'ratings'} · ${community.reviewCount} ${community.reviewCount === 1 ? 'review' : 'reviews'}`}</Text>
            </Box>
            <RatingBars distribution={community.distribution} testID="rating-bars" />
          </Box>
        )}
        {community.people > 0 ? (
          <Box style={s.faces} testID="community-people">
            {community.faces.map((p) => <Avatar key={p.did} name={p.displayName ?? p.handle ?? '?'} src={p.avatarUrl} />)}
            <Text style={s.ratingMeta}>{`${community.people} ${community.people === 1 ? 'person has' : 'people have'} this in their library${community.inProgress > 0 ? ` · ${community.inProgress} ${watching} now` : ''}`}</Text>
          </Box>
        ) : null}
        </Box>
      </Section>
      <ElsewhereSection title={title} />
      <SharePanel title="Share this title" body={`Send this page to someone who would like ${title.title}.`} text={`${title.englishTitle} on Peak Fiction`} path={title.path} testID="title-share" />
      <Section title="Reviews">
        <Box style={s.stack}>
        {community.reviews.length === 0 ? (
          <Text as="p" style={s.note}>No reviews yet.</Text>
        ) : (
          <Box style={s.stack}>
            {scores.length > 1 ? (
              <ChoiceGroup testID="review-filter">
                <Choice selected={only === null} onPress={() => setOnly(null)} testID="review-filter-all">All</Choice>
                {scores.map((n) => <Choice key={n} shape="square" selected={only === n} onPress={() => setOnly(only === n ? null : n)} label={`Only reviews that scored it ${n}`} testID={`review-filter-${n}`}>{String(n)}</Choice>)}
              </ChoiceGroup>
            ) : null}
            <Box as="ul" style={s.reviews} testID="reviews">
              {shown.map((r, i) => (
                <ReviewItem key={r.actor.did} id={r.actor.did} who={r.actor.displayName ?? r.actor.handle ?? 'Someone'} avatar={r.actor.avatarUrl} whoHref={profileHref(r.actor)} about={`${r.titles} ${r.titles === 1 ? 'title' : 'titles'} · ${r.reviews} ${r.reviews === 1 ? 'review' : 'reviews'}`} when={ago(r.updatedAt)} score={r.score} text={r.review} last={i === shown.length - 1} />
              ))}
            </Box>
          </Box>
        )}
        {community.reviewCount > community.reviews.length ? <Text style={s.hint}>{`Showing the newest ${community.reviews.length} of ${community.reviewCount}.`}</Text> : null}
        </Box>
      </Section>
      {community.similar.length > 0 ? (
        <Section title="People who have this also have">
          <PosterGrid testID="similar">
            {community.similar.map((t) => <Poster key={t.id} title={t.title} meta={titleMeta(t)} cover={t.cover} href={titleHref(t.id)} />)}
          </PosterGrid>
        </Section>
      ) : null}
    </Box>
  );
}

// Some sources give names in lower case.
const proper = (name: string) => (name === name.toLowerCase() ? name.replace(/(^|[\s(-])\p{L}/gu, (m) => m.toUpperCase()) : name);

function Genres({ title }: { title: TitleDetail }) {
  if (title.genres.length === 0) return null;
  return <TagGroup label="Genres" testID="title-genres">{title.genres.map((g) => <Tag key={g} tone="accent" href={tagHref(g)} label={`${proper(g)}, more titles`}>{proper(g)}</Tag>)}</TagGroup>;
}

const TAGS_SHOWN = 10;

function Facts({ title }: { title: TitleDetail }) {
  const s = useStyles(styles);
  const [allTags, setAllTags] = useState(false);
  type Value = { text: string; href?: string };
  // People and studios open the page of everything else they made.
  const credits = new Map<string, Value[]>();
  for (const c of title.credits) {
    const list = credits.get(c.role) ?? [];
    if (!list.some((v) => v.text === proper(c.name))) list.push({ text: proper(c.name), href: creatorHref(c.name) });
    credits.set(c.role, list);
  }
  const links = title.externalIds.flatMap((x) => (SITES[x.site] ? [SITES[x.site] ?? ''] : []));
  const plain = (values: string[]): Value[] => values.map((text) => ({ text }));
  const facts: Array<[string, Value[]]> = [];
  const release = releaseWord(title.status);
  if (release) facts.push(['Release', plain([release])]);
  if (title.volumes) facts.push(['Volumes', plain([String(title.volumes)])]);
  for (const [role, names] of credits) facts.push([ROLES[role] ?? role, names.slice(0, 4)]);
  const tags = allTags ? title.tags : title.tags.slice(0, TAGS_SHOWN);
  if (tags.length) facts.push(['Tags', tags.map((g) => ({ text: proper(g), href: tagHref(g) }))]);
  if (title.otherTitles.length) facts.push(['Also known as', plain(title.otherTitles)]);
  if (links.length) facts.push(['Also listed on', plain([...new Set(links)])]);
  return (
    <Box style={s.side}>
      <Box style={s.facts} testID="title-facts">
        {facts.map(([label, values]) => (
          <Box key={label} style={s.fact}>
            <Text style={s.factLabel}>{label}</Text>
            <TagGroup label={label} testID={`facts-${label.toLowerCase().replace(/\s+/g, '-')}`}>
              {values.map((v) => <Tag key={v.text} href={v.href} label={v.href ? `${v.text}, more titles` : undefined}>{v.text}</Tag>)}
            </TagGroup>
            {label === 'Tags' && title.tags.length > TAGS_SHOWN ? (
              <Box style={s.back}>
                <Button size="sm" variant="secondary" onPress={() => setAllTags((v) => !v)} testID="tags-more">{allTags ? 'Show fewer' : `Show all ${title.tags.length}`}</Button>
              </Box>
            ) : null}
          </Box>
        ))}
      </Box>
      <Text style={s.credit}>{`${title.source.attribution} ${title.source.licence}.`}</Text>
    </Box>
  );
}

/** Web only: swaps the address shown for this page without loading anything. The phone app has no address bar. */
function showAddress(path: string): void {
  const w = (globalThis as { window?: { location?: { pathname?: string; search?: string; hash?: string }; history?: { replaceState?: (state: unknown, unused: string, url: string) => void; state?: unknown } } }).window;
  if (!w?.location?.pathname || !w.history?.replaceState) return;
  if (w.location.pathname !== path && /^\/title\/\d+/.test(w.location.pathname)) w.history.replaceState(w.history.state ?? null, '', `${path}${w.location.search ?? ''}${w.location.hash ?? ''}`);
}

export function TitleScreen({ id, topInset }: { id: number; topInset?: number }) {
  const s = useStyles(styles);
  const { client, viewer, signedOut, libraryVersion } = useAppData();
  const navigate = useNavigate();
  const wide = useBreakpoint() === 'lg';
  // What people here made of it is for people here: signed out, it is not asked for.
  const community = useLoad(() => (signedOut ? Promise.resolve(null) : client.community(id, libraryVersion || undefined)), [id, libraryVersion, signedOut], `community:${id}:${signedOut ? 'out' : 'in'}`);
  const loaded = useLoad(() => client.title(id), [id, viewer?.did ?? null], `title:${id}:${viewer?.did ?? ''}`);
  // On the web the address bar takes the title's own address, so a copied link says what it leads to.
  const path = loaded.state === 'done' ? loaded.data.title.path : null;
  useEffect(() => {
    if (path) showAddress(path);
  }, [path]);

  return (
    <Page testID="screen-title" topInset={topInset}>
      <BackButton to="/" />
      {loaded.state === 'loading' ? <TitleSkeleton /> : null}
      {loaded.state === 'error' ? (
        <Box style={s.main}>
          <Text as="h1" style={s.title}>Title not found</Text>
          <Text as="p" style={s.note} testID="title-error">{loaded.message}</Text>
          <Box style={s.actions}><Button size="sm" onPress={() => navigate(signedOut ? '/' : '/search')}>{signedOut ? 'Back to the start' : 'Back to search'}</Button></Box>
        </Box>
      ) : null}
      {loaded.state === 'done' ? (
        <>
          {/* Phones: a small cover beside the names. Desktop: the cover heads the left column, over your entry. */}
          {wide ? null : (
            <Box style={s.head}>
              <CoverArt title={loaded.data.title.title} src={loaded.data.title.cover} size="feed" />
              <Box style={s.names}>
              <Box style={s.titleBlock}>
                <Box style={s.titleBlock}>
                  <Text as="h1" style={s.title} testID="title-name">{loaded.data.title.title}</Text>
                  {loaded.data.title.nativeTitle ? <Text style={s.native} lang={loaded.data.title.nativeTitle.lang}>{loaded.data.title.nativeTitle.text}</Text> : null}
                  <Text style={s.meta}>{titleMeta(loaded.data.title)}</Text>
                </Box>
              </Box>
              {community.state === 'done' && community.data ? <RatingLine community={community.data} /> : null}
              <Genres title={loaded.data.title} />
            </Box>
            </Box>
          )}
          <Box style={s.columns}>
            <Box style={s.main}>
              {wide ? <CoverArt title={loaded.data.title.title} src={loaded.data.title.coverLarge ?? loaded.data.title.cover} fallback={loaded.data.title.cover} size="fill" /> : null}
              {viewer ? (
                <>
                  <Editor key={`${id}-${viewer.did}`} title={loaded.data.title} initial={loaded.data.entry} />
                  <ListsPicker key={`lists-${id}-${viewer.did}`} title={loaded.data.title} />
                </>
              ) : (
                <Panel
                  title="Track this title"
                  body="Sign in to set a status, count episodes or chapters, score it and write a review. Your entries are saved to your own account."
                  action={<Button size="sm" href="/" testID="sign-in-prompt">Sign in</Button>}
                />
              )}
            </Box>
            <Box style={s.info}>
              {wide ? <Box style={s.names}>
                <Text as="h1" style={s.title} testID="title-name">{loaded.data.title.title}</Text>
              {loaded.data.title.nativeTitle ? <Text style={s.native} lang={loaded.data.title.nativeTitle.lang}>{loaded.data.title.nativeTitle.text}</Text> : null}
                <Text style={s.meta}>{titleMeta(loaded.data.title)}</Text>
              {community.state === 'done' && community.data ? <RatingLine community={community.data} /> : null}
                <Genres title={loaded.data.title} />
                </Box> : null}
              <About title={loaded.data.title} />
              <Facts title={loaded.data.title} />
              <Related title={loaded.data.title} />
              {community.state === 'loading' ? <CommunitySkeleton /> : null}
              {community.state === 'done' && community.data ? <CommunitySection title={loaded.data.title} community={community.data} /> : null}
              {signedOut ? (
                <Panel
                  title="Ratings and reviews"
                  body="Sign in to see how people here scored this, read their reviews and find similar titles."
                  action={<Button size="sm" variant="secondary" href="/" testID="community-sign-in">Sign in</Button>}
                />
              ) : null}
            </Box>
          </Box>
        </>
      ) : null}
    </Page>
  );
}
