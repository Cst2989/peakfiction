// The shapes the API returns, and the checks that prove a response has them.
import { STATUSES } from '../components/Status/status';
import type { Media, Status } from '../components/Status/status';
import { arr, bool, nullable, num, obj, oneOf, str } from './check';
import type { Check } from './check';

export type Viewer = { did: string; handle: string | null; displayName: string | null; avatarUrl: string | null };
export type NativeTitle = { text: string; lang: string };
export type TitleSummary = {
  id: number;
  key: string;
  media: Media;
  format: string;
  title: string;
  nativeTitle: NativeTitle | null;
  year: number | null;
  /** Episodes for anime, chapters for manga. Null when unknown. */
  total: number | null;
  /** False while the title is still coming out: `total` is then a count so far and may be behind. */
  totalFinal: boolean;
  /** A link to the cover, or null. */
  cover: string | null;
  volumes: number | null;
};
export type TitleDetail = TitleSummary & {
  /** The English name when known, else the main title. */
  englishTitle: string;
  /** The page's own address, with the name in it. */
  path: string;
  status: string;
  otherTitles: string[];
  genres: string[];
  credits: Array<{ role: string; name: string }>;
  externalIds: Array<{ site: string; id: string }>;
  adult: boolean;
  description: string | null;
  /** Where the description comes from when not the catalog source: "Kitsu" or "the manga". */
  descriptionFrom: string | null;
  coverLarge: string | null;
  related: Array<{ title: TitleSummary; relation: string | null }>;
  tags: string[];
  ratings: Array<{ site: string; score: number; votes: number | null }>;
  source: { name: string; url: string; licence: string; attribution: string };
};
export type Entry = {
  status: Status;
  progress: number;
  score: number | null;
  review: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** What the last save changed. Null when not known. */
  change: EntryChange | null;
  /** The progress before the last save, when the progress is what changed. */
  changeFrom: number | null;
};
export type EntryChange = 'added' | 'status' | 'progress' | 'score' | 'review';
export type EntryInput = Pick<Entry, 'status' | 'progress' | 'score' | 'review'>;
export type LibraryItem = { title: TitleSummary; entry: Entry };
export type Activity = LibraryItem & { actor: Viewer; /** The reader follows this person on Bluesky. */ following: boolean };
export type RankedTitle = { title: TitleSummary; readers: number; average: number | null };
export type DataSource = { name: string; url: string; licence: string; licenceUrl: string; attribution: string };
export type ImportResult = { found: number; matched: number; saved: number; failed: number; unmatched: string[] };

const media = oneOf<Media>(['anime', 'manga']);
const nativeTitle = obj<NativeTitle>({ text: str, lang: str });
const summaryShape = {
  id: num, key: str, media, format: str, title: str, nativeTitle: nullable(nativeTitle), year: nullable(num), total: nullable(num), totalFinal: bool, cover: nullable(str), volumes: nullable(num),
};
export const titleSummary: Check<TitleSummary> = obj<TitleSummary>(summaryShape);
export const titleDetail: Check<TitleDetail> = obj<TitleDetail>({
  ...summaryShape,
  status: str,
  otherTitles: arr(str),
  genres: arr(str),
  credits: arr(obj({ role: str, name: str })),
  externalIds: arr(obj({ site: str, id: str })),
  adult: bool,
  englishTitle: str,
  path: str,
  description: nullable(str),
  descriptionFrom: nullable(str),
  coverLarge: nullable(str),
  related: arr(obj({ title: titleSummary, relation: nullable(str) })),
  tags: arr(str),
  ratings: arr(obj({ site: str, score: num, votes: nullable(num) })),
  source: obj({ name: str, url: str, licence: str, attribution: str }),
});
export const entry: Check<Entry> = obj<Entry>({
  status: oneOf<Status>(STATUSES), progress: num, score: nullable(num), review: nullable(str),
  startedAt: nullable(str), finishedAt: nullable(str), createdAt: str, updatedAt: str,
  change: nullable(oneOf<EntryChange>(['added', 'status', 'progress', 'score', 'review'])), changeFrom: nullable(num),
});
export const viewer: Check<Viewer> = obj<Viewer>({ did: str, handle: nullable(str), displayName: nullable(str), avatarUrl: nullable(str) });
export const libraryItem: Check<LibraryItem> = obj<LibraryItem>({ title: titleSummary, entry });
/** The numbers above a library. */
export type LibraryFacts = { total: number; counts: Record<Status, number>; average: number | null; peaks: number };
export const libraryFacts: Check<LibraryFacts> = obj<LibraryFacts>({
  total: num,
  counts: obj<Record<Status, number>>({ inProgress: num, planned: num, completed: num, onHold: num, dropped: num }),
  average: nullable(num),
  peaks: num,
});
/** One page of a library. `next` is the offset to ask for after it, or null at the end. */
export type LibraryPage = { items: LibraryItem[]; next: number | null; facts: LibraryFacts };
export const activity: Check<Activity> = obj<Activity>({ title: titleSummary, entry, actor: viewer, following: bool });
export const rankedTitle: Check<RankedTitle> = obj<RankedTitle>({ title: titleSummary, readers: num, average: nullable(num) });
export const dataSource: Check<DataSource> = obj<DataSource>({ name: str, url: str, licence: str, licenceUrl: str, attribution: str });
export const importResult: Check<ImportResult> = obj<ImportResult>({ found: num, matched: num, saved: num, failed: num, unmatched: arr(str) });

export type ListSummary = { rkey: string; name: string; description: string | null; /** Shown to nobody but its owner. */ hidden: boolean; count: number; covers: Array<string | null>; updatedAt: string };
export type ListDetail = { rkey: string; name: string; description: string | null; hidden: boolean; createdAt: string; updatedAt: string; owner: Viewer; items: TitleSummary[]; /** What the owner wrote beside a title, by title id. */ notes: Record<string, string> };
export type ListPatch = { name?: string; description?: string | null; hidden?: boolean; titleIds?: number[] };
/** A public list in the feed. */
export type FeedList = { owner: Viewer; list: ListSummary; following: boolean };
export type Review = { actor: Viewer; score: number | null; review: string; status: Status; updatedAt: string; titles: number; reviews: number };
export type Community = {
  people: number; inProgress: number; ratings: number; average: number | null;
  /** Index 0 is a score of 1, index 9 a score of 10. */
  distribution: number[];
  reviewCount: number; reviews: Review[]; faces: Viewer[]; similar: TitleSummary[];
};
export type SharedEntry = { person: Viewer; title: TitleSummary; entry: Entry };

/** Notes by title id. A server from before notes sends none, which reads as no notes. */
const textByKey: Check<Record<string, string>> = (v) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string')) : {});
export const listSummary: Check<ListSummary> = obj<ListSummary>({ rkey: str, name: str, description: nullable(str), hidden: bool, count: num, covers: arr(nullable(str)), updatedAt: str });
export const listDetail: Check<ListDetail> = obj<ListDetail>({ rkey: str, name: str, description: nullable(str), hidden: bool, createdAt: str, updatedAt: str, owner: viewer, items: arr(titleSummary), notes: textByKey });
export const review: Check<Review> = obj<Review>({ actor: viewer, score: nullable(num), review: str, status: oneOf<Status>(STATUSES), updatedAt: str, titles: num, reviews: num });
export const community: Check<Community> = obj<Community>({
  people: num, inProgress: num, ratings: num, average: nullable(num), distribution: arr(num), reviewCount: num, reviews: arr(review), faces: arr(viewer), similar: arr(titleSummary),
});
export const sharedEntry: Check<SharedEntry> = obj<SharedEntry>({ person: viewer, title: titleSummary, entry });

export type Tally = { goal: number | null; done: number };
export type Challenge = { year: number; mine: { anime: Tally; manga: Tally } | null; people: Array<{ person: Viewer; anime: Tally; manga: Tally }>; joined: number };
const tally: Check<Tally> = obj<Tally>({ goal: nullable(num), done: num });
const tallies = obj<{ anime: Tally; manga: Tally }>({ anime: tally, manga: tally });
export const challenge: Check<Challenge> = obj<Challenge>({ year: num, mine: nullable(tallies), people: arr(obj({ person: viewer, anime: tally, manga: tally })), joined: num });
export type PastChallenge = { year: number; anime: Tally; manga: Tally };
export const pastChallenge: Check<PastChallenge> = obj<PastChallenge>({ year: num, anime: tally, manga: tally });

/** Titles that share a tag or a creator, a page at a time. */
/** Widely known titles with covers, for the welcome page's pictures. */
export type Showcase = { anime: TitleSummary[]; manga: TitleSummary[]; /** Counted, not rounded: titles in the catalog, and the people and entries Peak Fiction has seen. */ stats: { anime: number; manga: number; members: number; entries: number } };
export const showcase: Check<Showcase> = obj<Showcase>({ anime: arr(titleSummary), manga: arr(titleSummary), stats: obj({ anime: num, manga: num, members: num, entries: num }) });
export type BrowsePage = { name: string; counts: { anime: number; manga: number }; items: TitleSummary[]; next: number | null };
export const browsePage: Check<BrowsePage> = obj<BrowsePage>({ name: str, counts: obj({ anime: num, manga: num }), items: arr(titleSummary), next: nullable(num) });

/** One recommended title, with why it is here. */
export type PickedTitle = { title: TitleSummary; /** What other sites' users scored it, out of 10. */ outside: number | null; reason: string; /** What it is about, in a few sentences. */ description: string | null; /** Tags it shares with the reader's taste. */ shared: string[]; kind: 'taste' | 'series' | 'must' };
/** start: too little to go on, well-loved titles only. warming: a mix. tuned: all from the reader's taste. */
export type Recommendations = { stage: 'start' | 'warming' | 'tuned'; signals: number; needed: number; picks: PickedTitle[]; /** Where the next ten start. Null at the end. */ next: number | null };
/** The answer to a 3x3. `model` is "peak" for our own model, otherwise the name of the outside one that chose. */
/** The AI pick: whether it is on, how many the reader has used today, and the daily limit (null when there is none). */
export type AiUse = { enabled: boolean; used: number; limit: number | null };
export type GridAnswer = { pick: PickedTitle | null; model: string; ai: AiUse };
const pick: Check<PickedTitle> = obj<PickedTitle>({ title: titleSummary, outside: nullable(num), reason: str, description: nullable(str), shared: arr(str), kind: oneOf<PickedTitle["kind"]>(['taste', 'series', 'must']) });
export const recommendations: Check<Recommendations> = obj<Recommendations>({ stage: oneOf<Recommendations['stage']>(['start', 'warming', 'tuned']), signals: num, needed: num, picks: arr(pick), next: nullable(num) });
export const aiUse: Check<AiUse> = obj<AiUse>({ enabled: bool, used: num, limit: nullable(num) });
export const gridAnswer: Check<GridAnswer> = obj<GridAnswer>({ pick: nullable(pick), model: str, ai: aiUse });
export const feedList: Check<FeedList> = obj<FeedList>({ owner: viewer, list: listSummary, following: bool });
export const pickedTitle = pick;

/** Something that came out for a title the reader follows. */
export type NewsItem = { kind: 'chapters' | 'airing' | 'season'; title: TitleSummary; headline: string; detail: string; at: string | null };
export const newsItem: Check<NewsItem> = obj<NewsItem>({ kind: oneOf(['chapters', 'airing', 'season'] as const), title: titleSummary, headline: str, detail: str, at: nullable(str) });


/** One season from a Crunchyroll history matched to a title, and what would be saved for it. */
export type CrunchyMatch = { from: string; title: TitleSummary; status: Status; progress: number; /** add: new. update: already yours, moves forward. keep: already yours, left alone. */ action: 'add' | 'update' | 'keep'; /** Where your entry stands now, when you have one. */ was: number | null; /** The score your entry already has. */ score: number | null };
export type CrunchyPreview = { found: number; matches: CrunchyMatch[]; unmatched: string[] };
export const crunchyPreview: Check<CrunchyPreview> = obj<CrunchyPreview>({
  found: num,
  matches: arr(obj<CrunchyMatch>({ from: str, title: titleSummary, status: oneOf<Status>(['inProgress', 'planned', 'completed', 'onHold', 'dropped']), progress: num, action: oneOf<'add' | 'update' | 'keep'>(['add', 'update', 'keep']), was: nullable(num), score: nullable(num) })),
  unmatched: arr(str),
});

/** How the site is used, for the person who runs it. One number per period, oldest first; the last period is the one we are in. */
export type UsageSpan = 'week' | 'month' | 'quarter';
export type UsageReport = {
  by: UsageSpan;
  /** Today in UTC, as YYYY-MM-DD. */
  today: string;
  /** The first day of each period, as YYYY-MM-DD. */
  periods: string[];
  goals: Array<{ by: string; target: number; label: string }>;
  members: { now: number; joined: number[]; active: number[]; returning: number[]; total: number[]; weeklyPace: number };
  pulse: { day: number; week: number; month: number };
  now: { entries: number; reviews: number; lists: number };
  funnel: Array<{ step: string; count: number }>;
  cohorts: { unit: 'week' | 'month'; rows: Array<{ start: string; size: number; kept: Array<number | null> }> };
  aha: { eligible: number; kept: number; rows: Array<{ event: string; did: number; didKept: number; not: number; notKept: number }> };
  habit: { days: number[]; quiet14: number; quiet30: number; oneDay: number };
  features: Array<{ event: string; members: number; recent: number; repeat: number; counts: number[]; kinds: Array<{ detail: string; counts: number[] }> }>;
  sources: Array<{ source: string; joined: number; activated: number; returned: number }>;
  strongest: Array<{ did: string; handle: string | null; displayName: string | null; joined: string; days28: number; activeDays: number; entries: number; reviews: number; lists: number; features: number }>;
};
export const usageReport: Check<UsageReport> = obj<UsageReport>({
  by: oneOf<UsageSpan>(['week', 'month', 'quarter']),
  today: str,
  periods: arr(str),
  goals: arr(obj({ by: str, target: num, label: str })),
  members: obj({ now: num, joined: arr(num), active: arr(num), returning: arr(num), total: arr(num), weeklyPace: num }),
  pulse: obj({ day: num, week: num, month: num }),
  now: obj({ entries: num, reviews: num, lists: num }),
  funnel: arr(obj({ step: str, count: num })),
  cohorts: obj({ unit: oneOf<'week' | 'month'>(['week', 'month']), rows: arr(obj({ start: str, size: num, kept: arr(nullable(num)) })) }),
  aha: obj({ eligible: num, kept: num, rows: arr(obj({ event: str, did: num, didKept: num, not: num, notKept: num })) }),
  habit: obj({ days: arr(num), quiet14: num, quiet30: num, oneDay: num }),
  features: arr(obj({ event: str, members: num, recent: num, repeat: num, counts: arr(num), kinds: arr(obj({ detail: str, counts: arr(num) })) })),
  sources: arr(obj({ source: str, joined: num, activated: num, returned: num })),
  strongest: arr(obj({ did: str, handle: nullable(str), displayName: nullable(str), joined: str, days28: num, activeDays: num, entries: num, reviews: num, lists: num, features: num })),
});

/** What the hover card says about a title. `english` only when it differs from the main title. */
export type TitlePeek = { title: string; english: string | null; description: string | null; media: Media; format: string; year: number | null; total: number | null; /** The catalog's word for where its release stands, such as "upcoming". */ status: string; genres: string[]; /** Out of 10, from other sites. */ score: number | null };
export const titlePeek: Check<TitlePeek> = obj<TitlePeek>({ title: str, english: nullable(str), description: nullable(str), media, format: str, year: nullable(num), total: nullable(num), status: str, genres: arr(str), score: nullable(num) });

/** An assistant, such as Claude, that the person let act for them. */
export type AgentConnection = { id: string; name: string; scope: string[]; /** When it was approved or last renewed. */ since: string };
export const agentConnection: Check<AgentConnection> = obj<AgentConnection>({ id: str, name: str, scope: arr(str), since: str });
/** What the approval page shows about an assistant asking for access. `viewer` is null when nobody is signed in. */
export type ConnectRequest = { assistant: string; returnsTo: string; /** The request returns to Claude's own site or to this machine. Anything else could be anyone. */ known: boolean; scope: string[]; viewer: { handle: string | null; admin: boolean } | null };
export const connectRequest: Check<ConnectRequest> = obj<ConnectRequest>({ assistant: str, returnsTo: str, known: bool, scope: arr(str), viewer: nullable(obj({ handle: nullable(str), admin: bool })) });
