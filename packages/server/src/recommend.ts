// Recommendations: what to watch or read next.
//
// A reader's taste is the tags of what they liked, each weighted by how telling it is.
// Candidates are the best known titles that carry their strongest tags, plus what is
// related to titles they rated highly. Each candidate is scored by how well its tags match
// the taste, blended with how good other sites' users say it is. The same machinery, fed
// nine chosen titles instead of a library, answers "My 3x3".
import { sql, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import type { Media, Status } from './lexicon';
import { fillSynopses } from './synopsis';
import { cleanDescription, summarize } from './titles';
import type { TitleSummary } from './titles';

const { title } = schema;

/** How sure we are of someone's taste. Below three signals we only show well-loved titles. */
export type TasteStage = 'start' | 'warming' | 'tuned';
export const SIGNALS_TO_WARM = 3;
export const SIGNALS_TO_TUNE = 10;

export type Pick = {
  title: TitleSummary;
  /** What other sites' users scored it, out of 10. */
  outside: number | null;
  /** Why it is here, in words. */
  reason: string;
  /** What it is about, cut to a few sentences. Null when the catalog has none. */
  description: string | null;
  /** The tags it shares with the reader's taste, most telling first. */
  shared: string[];
  kind: 'taste' | 'series' | 'must';
};
export type Recommendations = { stage: TasteStage; /** Titles the taste is built from. */ signals: number; needed: number; picks: Pick[]; /** Pass as `offset` for more. Null at the end. */ next: number | null };
/** The genres the Discover filter offers, in lower case as the catalog has them. */
export const PICK_GENRES = ['action', 'adventure', 'comedy', 'drama', 'fantasy', 'romance', 'sci-fi', 'slice of life', 'mystery', 'psychological', 'supernatural', 'horror', 'thriller', 'sports', 'historical', 'music'] as const;
export type PickFilter = { media: Media; /** A genre, in lower case. */ genre?: string | null; finished?: boolean };

/** What one library entry says about taste: positive for liked, negative for disliked, zero for no opinion. */
export function signalWeight(e: { status: Status; score: number | null }): number {
  if (e.score !== null) {
    if (e.score >= 8) return (e.score - 6) / 2;
    if (e.score >= 6) return 0.3;
    return -(6 - e.score) / 2;
  }
  if (e.status === 'completed') return 0.6;
  if (e.status === 'inProgress') return 0.5;
  if (e.status === 'dropped') return -1;
  return 0;
}

export function stageOf(signals: number): TasteStage {
  return signals < SIGNALS_TO_WARM ? 'start' : signals < SIGNALS_TO_TUNE ? 'warming' : 'tuned';
}

export type TagCounts = Map<string, { anime: number; manga: number }>;
const CATALOG_SIZE = 350_000;
/** How telling a tag is: rare tags say more about taste than "comedy" does. */
export function tellingOf(counts: TagCounts, tag: string): number {
  const c = counts.get(tag);
  const titles = c ? c.anime + c.manga : 1;
  return Math.max(0.2, Math.log(CATALOG_SIZE / Math.max(titles, 1)));
}

export type Liked = { id: number; name: string; weight: number; score: number | null; status: Status; tags: string[] };
export type Taste = { weights: Map<string, number>; length: number; liked: Liked[]; signals: number };

/** Tags that describe the catalog entry rather than the story: they say nothing about taste. */
const NOT_TASTE = /^(adapted to |anime$|manga$|manhwa$|manhua$|full color|long strip|web comic|official colored|21st century|20th century|canon filler|real-world location|pov$|colour coded|heterosexual$|present$|winter$|spring$|summer$|autumn$|fall$|season$)|award|to be split|to be deleted/;

/** Builds a taste from titles and how much each counts. */
export function tasteOf(entries: Liked[], counts: TagCounts): Taste {
  const weights = new Map<string, number>();
  let signals = 0;
  for (const e of entries) {
    if (e.weight === 0) continue;
    signals += 1;
    for (const tag of e.tags) {
      if (NOT_TASTE.test(tag)) continue;
      weights.set(tag, (weights.get(tag) ?? 0) + e.weight * tellingOf(counts, tag));
    }
  }
  // Keep the strongest: a long tail of weak tags only adds noise.
  const kept = new Map([...weights].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 120));
  let squares = 0;
  for (const w of kept.values()) squares += w * w;
  return { weights: kept, length: Math.sqrt(squares), liked: entries.filter((e) => e.weight > 0).sort((a, b) => b.weight - a.weight).slice(0, 40), signals };
}

export type Candidate = { id: number; name: string; popularity: number; outside: number | null; tags: string[]; related: boolean };

/** How well a candidate's tags line up with a taste, from -1 to 1. */
export function matchOf(taste: Taste, tags: string[], counts: TagCounts): number {
  if (taste.length === 0) return 0;
  let dot = 0;
  let squares = 0;
  for (const tag of tags) {
    if (NOT_TASTE.test(tag)) continue;
    const telling = tellingOf(counts, tag);
    squares += telling * telling;
    dot += (taste.weights.get(tag) ?? 0) * telling;
  }
  return squares === 0 ? 0 : dot / (taste.length * Math.sqrt(squares));
}

/** How good and how well known a title is, from 0 to 1. Popularity means different things for anime and manga (see title.popularity). */
export function qualityOf(c: { outside: number | null; popularity: number }, media: Media): number {
  const score = (c.outside ?? 6.5) / 10;
  const known = media === 'manga' ? Math.min(1, Math.log10(1 + c.popularity) / 5.5) : c.popularity >= 2000 ? 1 : c.popularity >= 1000 ? 0.6 : 0.3;
  return 0.6 * score + 0.4 * known;
}

/** The liked title a candidate has most in common with, and the tags they share, most telling first. */
export function closestTo(taste: Taste, c: Candidate, counts: TagCounts): { liked: Liked; shared: string[] } | null {
  const own = new Set(c.tags);
  let best: { liked: Liked; value: number; shared: string[] } | null = null;
  for (const liked of taste.liked) {
    const shared = liked.tags.filter((t) => own.has(t) && !NOT_TASTE.test(t));
    const value = shared.reduce((sum, t) => sum + tellingOf(counts, t), 0) * liked.weight;
    if (shared.length > 0 && (!best || value > best.value)) best = { liked, value, shared };
  }
  if (!best) return null;
  return { liked: best.liked, shared: best.shared.sort((a, b) => tellingOf(counts, b) - tellingOf(counts, a)).slice(0, 3) };
}

/** Why a candidate is recommended, in words. */
export function reasonFor(taste: Taste, c: Candidate, counts: TagCounts): { reason: string; shared: string[] } {
  const best = closestTo(taste, c, counts);
  if (!best) return { reason: 'Close to what you rate highly', shared: [] };
  const l = best.liked;
  const how = l.score !== null ? `you gave ${l.name} ${l.score === 8 ? 'an' : 'a'} ${l.score}` : l.status === 'completed' ? `you finished ${l.name}` : `you are on ${l.name}`;
  return { reason: `Because ${how}`, shared: best.shared };
}

/** A rough "same series" key: the first two words of the name. Keeps one series from filling the list. */
const seriesKey = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).join(' ');

export type Ranked = { candidate: Candidate; score: number; match: number };

/** Below this, other sites' users did not think much of it: not something to recommend, however close the tags. */
const GOOD_ENOUGH = 7.2;

/**
 * Orders candidates for a taste. One per series, nothing rated poorly elsewhere, and at
 * most one in four may be "more of a series you already rated": the point is finding new things.
 * `avoid` are series the reader already named, as for a 3x3: those are left out entirely.
 */
export function rank(taste: Taste, candidates: Candidate[], counts: TagCounts, media: Media, opts: { avoid?: string[]; newOnly?: boolean } = {}): Ranked[] {
  const avoid = new Set((opts.avoid ?? []).map(seriesKey));
  const scored = candidates
    .filter((c) => (c.outside === null || c.outside >= GOOD_ENOUGH) && !avoid.has(seriesKey(c.name)) && !(opts.newOnly && c.related))
    .map((candidate) => ({ candidate, match: matchOf(taste, candidate.tags, counts) }));
  const top = Math.max(0.0001, ...scored.map((s) => s.match));
  const ranked = scored
    .filter((s) => s.match > 0)
    .map((s) => ({ ...s, score: 0.6 * (s.match / top) + 0.4 * qualityOf(s.candidate, media) + (s.candidate.related ? 0.05 : 0) }))
    .sort((a, b) => b.score - a.score || a.candidate.id - b.candidate.id);
  const series = new Set<string>();
  const out: Ranked[] = [];
  let related = 0;
  for (const r of ranked) {
    const key = seriesKey(r.candidate.name);
    if (series.has(key)) continue;
    if (r.candidate.related && related >= Math.ceil((out.length + 1) / 4)) continue;
    series.add(key);
    if (r.candidate.related) related += 1;
    out.push(r);
  }
  return out;
}

// ---------- the database side ----------

/** Every tag with how many anime and manga carry it. Small, and only changes when the catalog is reloaded: callers should keep it. */
export async function loadTagCounts(db: Db): Promise<TagCounts> {
  const rows = (await db.execute(sql`select tag, anime, manga from tag_stat`)) as unknown as Array<{ tag: string; anime: number; manga: number }>;
  return new Map(rows.map((r) => [r.tag, { anime: r.anime, manga: r.manga }]));
}

const listOf = (values: Array<string | number>) => sql.join(values.map((v) => sql`${v}`), sql`, `);
/**
 * A name without what marks it as a later part: "Boku no Hero Academia: Final Season" and
 * "Shingeki no Kyojin Season 3 Part 2" come down to the name of the series itself.
 */
export function seriesBase(name: string): string {
  return name.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()
    .replace(/ (the )?((final|last|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(st|nd|rd|th)) season|season \d+|s\d+|part \d+|cour \d+|\d+(st|nd|rd|th) (part|cour)|kanketsu hen|final chapters?)( .*)?$/u, '')
    .replace(/ (\d{1,2}|ii|iii|iv|v|vi|vii|viii)$/u, '')
    .trim();
}

const SEASONS = ['winter', 'spring', 'summer', 'fall'];
type Part = { id: number; name: string; year: number | null; season: string | null; format: string };
const when = (p: Part): number => (p.year ?? 9999) * 4 + Math.max(0, SEASONS.indexOf(p.season ?? ''));

/** Which of the titles linked to `later` is where its series begins, if `later` is not the beginning itself. */
export function startOf(later: Part, linked: Part[]): Part | null {
  const base = seriesBase(later.name);
  const earlier = linked.filter((p) => {
    if (p.id === later.id || (p.format !== 'tv' && p.format !== later.format)) return false;
    const own = seriesBase(p.name);
    // The same series: the later part's name begins with the earlier one's, whole words only.
    if (own === '' || !(base === own || base.startsWith(`${own} `))) return false;
    return when(p) < when(later) || (when(p) === when(later) && p.name.length < later.name.length);
  });
  earlier.sort((x, y) => when(x) - when(y) || x.name.length - y.name.length || x.id - y.id);
  return earlier[0] ?? null;
}

/**
 * For candidates that are a later season, the first season of the same series: someone who has not
 * seen a show should be pointed at where it begins. The catalog links the parts of a series, and also
 * links crossovers, so a link alone is not enough: the names have to agree as well.
 */
export async function firstOfSeries(db: Db, candidates: Candidate[], media: Media): Promise<Map<number, Candidate>> {
  const out = new Map<number, Candidate>();
  if (candidates.length === 0) return out;
  const roots = candidates.map((c) => c.id);
  const rows = (await db.execute(sql`
    with recursive near(root, id, depth) as (
      select t.id, t.id, 0 from title t where t.id in (${listOf(roots)})
      union
      -- Links are stored both ways round, so following them one way reaches everything and uses the index.
      select n.root, r.related_id, n.depth + 1
      from near n join title_relation r on r.title_id = n.id where n.depth < 3
    )
    select distinct n.root, t.id, t.title_main as name, t.year, t.season, t.format
    from near n join title t on t.id = n.id
    where t.media = ${media} and not t.nsfw and t.removed_at is null and t.status <> 'upcoming'
    limit 6000`)) as unknown as Array<{ root: number | string; id: number | string; name: string; year: number | null; season: string | null; format: string }>;
  const parts = rows.map((r) => ({ root: Number(r.root), id: Number(r.id), name: r.name, year: r.year, season: r.season, format: r.format }));
  const starts = new Map<number, number>();
  for (const c of candidates) {
    const self = parts.find((p) => p.root === c.id && p.id === c.id);
    const start = self ? startOf(self, parts.filter((p) => p.root === c.id)) : null;
    if (start) starts.set(c.id, start.id);
  }
  if (starts.size === 0) return out;
  const found = (await db.execute(sql`
    select t.id, t.title_main as name, t.popularity,
      (select r.score from title_rating r where r.title_id = t.id and r.site = 'combined') as outside,
      (select coalesce(json_agg(distinct lower(g.tag)), '[]'::json) from title_tag g where g.title_id = t.id) as tags
    from title t where t.id in (${listOf([...new Set(starts.values())])})`)) as unknown as Array<{ id: number | string; name: string; popularity: number; outside: number | null; tags: string[] }>;
  const byId = new Map(found.map((r) => [Number(r.id), { id: Number(r.id), name: r.name, popularity: r.popularity, outside: r.outside, tags: r.tags, related: false }]));
  for (const [from, to] of starts) {
    const start = byId.get(to);
    if (start) out.set(from, start);
  }
  return out;
}

/** Not a sequel, film or spin-off of anything in the person's library, whichever way round the catalog links them. */
const notRelated = (did: string, id: ReturnType<typeof sql>) => sql`
  and not exists (select 1 from title_relation r join entry e on e.title_id = r.title_id where e.did = ${did} and r.related_id = ${id})
  and not exists (select 1 from title_relation r join entry e on e.title_id = r.related_id where e.did = ${did} and r.title_id = ${id})`;
const IN_GENRE = 500;
const PER_TAG = 70;

/** A person's library as taste signals, with each title's tags. */
export async function likedOf(db: Db, did: string, only?: number[]): Promise<Liked[]> {
  const narrowed = only && only.length ? sql`and e.title_id in (${listOf(only)})` : sql``;
  const rows = (await db.execute(sql`
    select e.title_id as id, t.title_main as name, e.status, e.score,
      (select coalesce(json_agg(distinct lower(g.tag)), '[]'::json) from title_tag g where g.title_id = e.title_id) as tags
    from entry e join title t on t.id = e.title_id
    where e.did = ${did} ${narrowed}
    order by e.updated_at desc limit 1500`)) as unknown as Array<{ id: number | string; name: string; status: Status; score: number | null; tags: string[] }>;
  return rows.map((r) => ({ id: Number(r.id), name: r.name, status: r.status, score: r.score, tags: r.tags, weight: signalWeight(r) }));
}

/**
 * Titles worth scoring for a taste: the best known ones for each of its strongest tags,
 * and whatever is related to the titles behind it. Nothing the person already has.
 */
export async function candidatesFor(db: Db, taste: Taste, counts: TagCounts, filter: PickFilter, did: string | null, opts: { /** Leave out sequels, films and spin-offs of what the person already has. */ unknownOnly?: boolean } = {}): Promise<Candidate[]> {
  const of = (tag: string) => counts.get(tag)?.[filter.media] ?? 0;
  const strongest = [...taste.weights].filter(([tag, w]) => w > 0 && of(tag) > 0).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([tag]) => tag);
  if (strongest.length === 0) return [];
  // tag_title holds each tag's titles best known first, without adult or removed ones: a short read of one index.
  const notMine = (id: ReturnType<typeof sql>) => did ? sql`and not exists (select 1 from entry e where e.did = ${did} and e.title_id = ${id}) ${opts.unknownOnly ? notRelated(did, id) : sql``}` : sql``;
  const done = filter.finished ? sql`and x.finished` : sql``;
  const parts = [];
  if (filter.genre) {
    // With a genre chosen, start from the genre: its best known titles, each then scored against the taste.
    parts.push(sql`(select x.title_id as id, false as related from tag_title x
      where x.media = ${filter.media} and x.tag = ${filter.genre} ${done} ${notMine(sql`x.title_id`)}
      order by x.popularity desc, x.title_id limit ${IN_GENRE})`);
  } else {
    parts.push(sql`select c.id, false as related from unnest(array[${listOf(strongest)}]::text[]) as tg(tag) cross join lateral (
      select x.title_id as id from tag_title x
      where x.media = ${filter.media} and x.tag = tg.tag ${done} ${notMine(sql`x.title_id`)}
      order by x.popularity desc, x.title_id limit ${PER_TAG}) c`);
  }
  // The two catalog sources name a finished title differently.
  const finished = filter.finished ? sql`and t.status in ('finished', 'completed')` : sql``;
  const genre = filter.genre ? sql`and (select true from title_tag f where f.title_id = t.id and lower(f.tag) = ${filter.genre} limit 1)` : sql``;
  const ok = sql`t.media = ${filter.media} and not t.nsfw and t.removed_at is null ${notMine(sql`t.id`)} ${finished} ${genre}`;
  const loved = taste.liked.filter((l) => l.weight >= 1).slice(0, 25).map((l) => l.id);
  if (loved.length && !opts.unknownOnly) parts.push(sql`select t.id, true as related from title_relation r join title t on t.id = r.related_id where r.title_id in (${listOf(loved)}) and ${ok}`);
  const rows = (await db.execute(sql`
    with found as (${sql.join(parts, sql` union all `)}),
    ids as (select id, bool_or(related) as related from found group by id)
    select t.id, t.title_main as name, t.popularity, ids.related,
      (select r.score from title_rating r where r.title_id = t.id and r.site = 'combined' and t.status <> 'upcoming') as outside,
      (select coalesce(json_agg(distinct lower(g.tag)), '[]'::json) from title_tag g where g.title_id = t.id) as tags
    from ids join title t on t.id = ids.id where t.removed_at is null`)) as unknown as Array<{ id: number | string; name: string; popularity: number; related: boolean; outside: number | null; tags: string[] }>;
  return rows.map((r) => ({ id: Number(r.id), name: r.name, popularity: r.popularity, related: r.related, outside: r.outside, tags: r.tags }));
}

type Described = TitleSummary & { blurb: string | null };

/** A description short enough for a list row: whole sentences up to about 320 characters. */
export function blurbOf(raw: string | null): string | null {
  const text = cleanDescription(raw)?.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  if (text.length <= 320) return text;
  const cut = text.slice(0, 320);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return stop > 120 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

async function summaries(db: Db, ids: number[]): Promise<Map<number, Described>> {
  if (ids.length === 0) return new Map();
  // Anime get their description the first time they are shown.
  await fillSynopses(db, ids);
  const rows = await db.select().from(title).where(sql`${title.id} in (${listOf(ids)})`);
  return new Map(rows.map((r) => [r.id, { ...summarize(r, []), blurb: blurbOf(r.synopsis) }]));
}

/** Splits what `summaries` found into the title and its description. */
const told = (t: Described): { title: TitleSummary; description: string | null } => {
  const { blurb, ...rest } = t;
  return { title: rest, description: blurb };
};

/**
 * Well-loved titles for someone we know nothing about: among the best known, the highest
 * rated on other sites. For manga the rating is pulled toward the middle when few people
 * voted, so a title with a hundred perfect scores does not beat one with a hundred thousand good ones.
 */
export async function mustSeeOrder(db: Db, filter: PickFilter, did: string | null, limit = 30, known: string[] = []): Promise<Slot[]> {
  // Nothing the person has, and nothing from a series they already know.
  const mine = did ? sql`and not exists (select 1 from entry e where e.did = ${did} and e.title_id = t.id) ${notRelated(did, sql`t.id`)}` : sql``;
  const status = filter.finished ? sql`and t.status in ('finished', 'completed')` : sql`and t.status in ('finished', 'ongoing', 'completed', 'releasing', 'hiatus')`;
  const rating = sql`(select r.score from title_rating r where r.title_id = t.id and r.site = 'combined' and t.status <> 'upcoming') as outside`;
  // With a genre, its ready-ordered list is read; without, titles themselves in order.
  const rows = (await db.execute(filter.genre
    ? sql`select t.id, t.title_main as name, t.popularity, ${rating}
        from tag_title x join title t on t.id = x.title_id
        where x.media = ${filter.media} and x.tag = ${filter.genre} and t.removed_at is null ${status} ${mine}
        order by x.popularity desc, x.title_id limit 400`
    : sql`select t.id, t.title_main as name, t.popularity, ${rating}
        from title t
        where t.media = ${filter.media} and not t.nsfw and t.removed_at is null ${status} ${mine}
        order by t.popularity desc limit 400`)) as unknown as Array<{ id: number | string; name: string; popularity: number; outside: number | null }>;
  const PRIOR_VOTES = 5000;
  const PRIOR_SCORE = 7.5;
  const scored = rows
    .filter((r) => r.outside !== null)
    .map((r) => {
      const outside = r.outside ?? 0;
      const value = filter.media === 'manga' ? (r.popularity * outside + PRIOR_VOTES * PRIOR_SCORE) / (r.popularity + PRIOR_VOTES) : outside;
      return { id: Number(r.id), name: r.name, outside, value };
    })
    .sort((a, b) => b.value - a.value || a.id - b.id);
  const perSeries = new Map<string, number>(known.map((name) => [seriesKey(name), 1]));
  const kept = scored.filter((r) => {
    const key = seriesKey(r.name);
    const n = perSeries.get(key) ?? 0;
    perSeries.set(key, n + 1);
    return n < 1;
  }).slice(0, limit);
  const word = filter.media === 'anime' ? 'Must watch' : 'Must read';
  return kept.map((k) => ({ id: k.id, outside: k.outside, reason: `${word}: rated ${k.outside.toFixed(1)} across other sites`, shared: [], kind: 'must' as const }));
}

/** Well-loved titles, with what each is about. */
export async function mustSee(db: Db, filter: PickFilter, did: string | null, limit = 30): Promise<Pick[]> {
  return picksAt(db, await mustSeeOrder(db, filter, did, limit), 0, limit);
}

/**
 * Turns part of an ordered list into full picks. Only this part's titles are read, and only
 * these get a description fetched: a page of ten is quick however long the list is.
 */
export async function picksAt(db: Db, order: Slot[], offset: number, limit: number): Promise<Pick[]> {
  const part = order.slice(offset, offset + limit);
  const found = await summaries(db, part.map((p) => p.id));
  return part.flatMap((p) => {
    const t = found.get(p.id);
    return t ? [{ ...told(t), outside: p.outside, reason: p.reason, shared: p.shared, kind: p.kind }] : [];
  });
}

async function picksFrom(db: Db, taste: Taste, ranked: Ranked[], counts: TagCounts, limit: number): Promise<Pick[]> {
  const top = ranked.slice(0, limit);
  const found = await summaries(db, top.map((r) => r.candidate.id));
  return top.flatMap((r) => {
    const t = found.get(r.candidate.id);
    if (!t) return [];
    const why = reasonFor(taste, r.candidate, counts);
    return [{ ...told(t), outside: r.candidate.outside, reason: why.reason, shared: why.shared, kind: r.candidate.related ? 'series' as const : 'taste' as const }];
  });
}

/** A pick before its title is read: enough to order a list and say why. */
export type Slot = { id: number; outside: number | null; reason: string; shared: string[]; kind: Pick['kind'] };
export type PickOrder = { stage: TasteStage; signals: number; needed: number; order: Slot[] };
/** How many picks one request returns. */
export const PICKS_PAGE = 10;

/**
 * What to watch or read next, as an ordered list of ids with reasons. Cheap to keep; pages are cut from it.
 * Only titles the person does not know: nothing in their library, and no sequel, film or spin-off of anything in it.
 * - start (under 3 signals, or signed out): well-loved titles only.
 * - warming (3 to 9): taste picks and well-loved titles, turn about.
 * - tuned (10 or more): taste picks.
 */
export async function recommendOrder(db: Db, did: string | null, filter: PickFilter, counts: TagCounts, limit = 30): Promise<PickOrder> {
  const library = did ? await likedOf(db, did) : [];
  const taste = tasteOf(library, counts);
  // Discover is for finding something new: nothing from a series already in the library, whatever its status there.
  const known = library.map((l) => l.name);
  const stage = stageOf(taste.signals);
  const base = { stage, signals: taste.signals, needed: SIGNALS_TO_TUNE };
  if (stage === 'start') return { ...base, order: await mustSeeOrder(db, filter, did, limit, known) };
  const ranked = rank(taste, await candidatesFor(db, taste, counts, filter, did, { unknownOnly: true }), counts, filter.media, { avoid: known, newOnly: true }).slice(0, limit);
  const mine: Slot[] = ranked.map((r) => {
    const why = reasonFor(taste, r.candidate, counts);
    return { id: r.candidate.id, outside: r.candidate.outside, reason: why.reason, shared: why.shared, kind: r.candidate.related ? 'series' : 'taste' };
  });
  if (stage === 'tuned' && mine.length >= 6) return { ...base, order: mine };
  // Not enough to go on, or a filter left too few: fill with well-loved titles, turn about.
  const loved = (await mustSeeOrder(db, filter, did, limit, known)).filter((m) => !mine.some((p) => p.id === m.id));
  const order: Slot[] = [];
  for (let i = 0; order.length < limit && (i < mine.length || i < loved.length); i++) {
    const a = mine[i];
    const b = loved[i];
    if (a) order.push(a);
    if (b && order.length < limit) order.push(b);
  }
  return { ...base, order };
}

/** One page of picks, and where the next one starts (null at the end). */
export async function recommend(db: Db, did: string | null, filter: PickFilter, counts: TagCounts, offset = 0, limit = PICKS_PAGE): Promise<Recommendations> {
  const { order, ...base } = await recommendOrder(db, did, filter, counts);
  return { ...base, picks: await picksAt(db, order, offset, limit), next: offset + limit < order.length ? offset + limit : null };
}

// ---------- My 3x3 ----------

export const GRID_SIZE = 9;
export type GridAnswer = { pick: Pick | null; /** Which model chose: ours, or an outside one given our shortlist. */ model: string };
/** An outside model may choose from our shortlist. It gets names and tags only, nothing about the person. */
export type Reranker = (input: { media: Media; grid: Array<{ name: string; tags: string[] }>; shortlist: Array<{ id: number; name: string; tags: string[]; outside: number | null }> }) => Promise<{ id: number; reason?: string; model: string } | null>;

export class GridError extends Error {}

/**
 * One recommendation from nine titles the person chose from their own library.
 * The nine must be anime or manga as asked, and watched, read or under way.
 * `seen` are picks already shown for this grid, so asking again gives another.
 */
export async function recommendFromGrid(db: Db, did: string, media: Media, titleIds: number[], counts: TagCounts, opts: { seen?: number[]; rerank?: Reranker; /** Take any nine titles, not only ones in the person's library. */ anyNine?: boolean } = {}): Promise<GridAnswer> {
  const ids = [...new Set(titleIds)];
  if (ids.length !== GRID_SIZE) throw new GridError(`Pick ${GRID_SIZE} different titles.`);
  let nine: Liked[];
  if (opts.anyNine) {
    // Any nine titles of the catalog: an assistant asking for an account that has no library yet.
    const rows = (await db.execute(sql`
      select t.id, t.title_main as name, t.media,
        (select coalesce(json_agg(distinct lower(g.tag)), '[]'::json) from title_tag g where g.title_id = t.id) as tags
      from title t where t.id in (${listOf(ids)}) and not t.nsfw`)) as unknown as Array<{ id: number | string; name: string; media: Media; tags: string[] }>;
    if (rows.length !== GRID_SIZE || rows.some((r) => r.media !== media)) throw new GridError(`All nine must be ${media} titles from the catalog. Check each id with search_titles.`);
    nine = rows.map((r) => ({ id: Number(r.id), name: r.name, status: 'completed' as Status, score: null, tags: r.tags, weight: 1 }));
  } else {
    const rows = (await db.execute(sql`
      select e.title_id as id, t.media, e.status from entry e join title t on t.id = e.title_id
      where e.did = ${did} and e.title_id in (${listOf(ids)})`)) as unknown as Array<{ id: number | string; media: Media; status: Status }>;
    if (rows.length !== GRID_SIZE || rows.some((r) => r.media !== media || (r.status !== 'completed' && r.status !== 'inProgress'))) {
      throw new GridError(`All nine must be ${media} you have finished or are on now.`);
    }
    // Each of the nine counts the same: the person chose them, whatever score they gave.
    nine = (await likedOf(db, did, ids)).map((l) => ({ ...l, weight: 1 }));
  }
  const taste = tasteOf(nine, counts);
  const seen = new Set(opts.seen ?? []);
  // Something new: nothing from the series of the nine, and no sequels or spin-offs of them.
  const ranked = rank(taste, await candidatesFor(db, taste, counts, { media }, did), counts, media, { avoid: nine.map((n) => n.name), newOnly: true }).filter((r) => !ids.includes(r.candidate.id)).filter((r) => !seen.has(r.candidate.id));
  // Where a series begins, not its latest season: a pick is for someone who has not seen it.
  const top = ranked.slice(0, 30);
  const starts = await firstOfSeries(db, top.map((r) => r.candidate), media);
  const firsts = [...new Set(starts.values())].map((c) => c.id);
  const known = firsts.length === 0 ? new Set<number>() : new Set(((await db.execute(sql`select title_id as id from entry where did = ${did} and title_id in (${listOf(firsts)})`)) as unknown as Array<{ id: number | string }>).map((r) => Number(r.id)));
  const taken = new Set<number>();
  const shortlist = top.flatMap((r) => {
    const start = starts.get(r.candidate.id);
    const next = start ? { ...r, candidate: start } : r;
    const id = next.candidate.id;
    // The first season is one of the nine, was already suggested or is in their library: they know this series.
    if (taken.has(id) || (start && (ids.includes(id) || seen.has(id) || known.has(id)))) return [];
    taken.add(id);
    return [next];
  });
  if (shortlist.length === 0) return { pick: null, model: 'peak' };
  let chosen = shortlist[0];
  let model = 'peak';
  let reason: string | undefined;
  if (opts.rerank) {
    const answer = await opts.rerank({
      media,
      grid: nine.map((n) => ({ name: n.name, tags: n.tags.slice(0, 25) })),
      shortlist: shortlist.map((s) => ({ id: s.candidate.id, name: s.candidate.name, tags: s.candidate.tags.slice(0, 25), outside: s.candidate.outside })),
    }).catch(() => null);
    const found = answer ? shortlist.find((s) => s.candidate.id === answer.id) : undefined;
    // An answer that is not on the shortlist is ignored: the model does not get to invent titles.
    if (answer && found) {
      chosen = found;
      model = answer.model;
      reason = answer.reason?.slice(0, 400);
    }
  }
  if (!chosen) return { pick: null, model };
  const [pick] = await picksFrom(db, taste, [chosen], counts, 1);
  if (!pick) return { pick: null, model };
  const closest = reasonFor(taste, chosen.candidate, counts);
  return { pick: { ...pick, reason: reason ?? (closest.reason.startsWith('Because') ? `Closest to your nine, most like ${closest.reason.replace(/^Because you (gave|finished|are on) /, '').replace(/ an? \d+$/, '')}` : closest.reason) }, model };
}

// ---------- suggestions for a list ----------

/**
 * Titles that would sit well on a list, given what is on it. Unlike the Discover picks these
 * may be titles the person already has: a list is often made of things you know.
 * An empty list is offered the person's own highest scored titles to start from.
 */
export async function suggestForList(db: Db, did: string, titleIds: number[], counts: TagCounts, limit = 12): Promise<Pick[]> {
  if (titleIds.length === 0) {
    const rows = (await db.execute(sql`
      select e.title_id as id, e.score from entry e join title t on t.id = e.title_id
      where e.did = ${did} and e.score >= 8 and not t.nsfw and t.removed_at is null
      order by e.score desc, e.updated_at desc limit ${limit}`)) as unknown as Array<{ id: number | string; score: number }>;
    const found = await summaries(db, rows.map((r) => Number(r.id)));
    return rows.flatMap((r) => {
      const t = found.get(Number(r.id));
      return t ? [{ ...told(t), outside: null, reason: `You gave it ${r.score === 8 ? 'an' : 'a'} ${r.score}`, shared: [], kind: 'taste' as const }] : [];
    });
  }
  const on = (await db.execute(sql`
    select t.id, t.title_main as name, t.media,
      (select coalesce(json_agg(distinct lower(g.tag)), '[]'::json) from title_tag g where g.title_id = t.id) as tags
    from title t where t.id in (${listOf(titleIds.slice(0, 60))})`)) as unknown as Array<{ id: number | string; name: string; media: Media; tags: string[] }>;
  const taste = tasteOf(on.map((r) => ({ id: Number(r.id), name: r.name, score: null, status: 'completed' as const, tags: r.tags, weight: 1 })), counts);
  const has = new Set(titleIds);
  // A list of anime is offered anime; a mixed one, both.
  const kinds = [...new Set(on.map((r) => r.media))];
  const perKind = await Promise.all(kinds.map(async (media) =>
    rank(taste, await candidatesFor(db, taste, counts, { media }, null), counts, media).filter((r) => !has.has(r.candidate.id)).slice(0, limit)));
  const merged: Ranked[] = [];
  for (let i = 0; merged.length < limit && perKind.some((list) => i < list.length); i++) {
    for (const list of perKind) {
      const r = list[i];
      if (r && merged.length < limit) merged.push(r);
    }
  }
  const found = await summaries(db, merged.map((r) => r.candidate.id));
  return merged.flatMap((r) => {
    const t = found.get(r.candidate.id);
    if (!t) return [];
    const near = closestTo(taste, r.candidate, counts);
    return [{ ...told(t), outside: r.candidate.outside, reason: near ? `Goes with ${near.liked.name}` : 'Close to what is on this list', shared: near?.shared ?? [], kind: r.candidate.related ? 'series' as const : 'taste' as const }];
  });
}
