// A Model Context Protocol server: lets an AI assistant such as Claude read the catalog, people's
// libraries and lists, and change the lists of the person who connected it.
//
// Every request comes with a token that person approved (see connect.ts), so the server always knows
// who is asking. Anything that writes is done as that person and nobody else: no tool takes a handle
// to write to. The protocol part is small enough to write out (JSON-RPC over one POST), so there is no SDK.
import type { OAuthSession } from '@atproto/oauth-client-node';
import { MAX_QUERY, MIN_QUERY, eq, schema, searchTitles } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { FIND_SORTS, findTitles, largeCovers } from './browse';
import type { AgentScope } from './connect';
import { findPerson, listLibrary, listPeak, listPopular, peakScore, weekStats } from './entries';
import type { RankedTitle } from './entries';
import { STATUSES, isListKey, isStatus } from './lexicon';
import { InputError, NotFoundError } from './library';
import { MAX_LIST_ITEMS, MAX_NOTE, NeedsNewSignInError, createList, deleteList, getList, listListsOf, parseListInput, updateList } from './lists';
import type { ListDetail } from './lists';
import { GRID_SIZE, GridError, PICK_GENRES, loadTagCounts, picksAt, recommendOrder } from './recommend';
import type { GridAnswer, TagCounts } from './recommend';
import { getTitleDetail } from './titles';
import type { TitleSummary } from './titles';
import { USAGE_SPANS, isUsageSpan } from './usage';
import type { UsageReport, UsageSpan } from './usage';

/** The most messages one request may hold. */
export const MCP_BATCH_MAX = 5;
/** How many requests one caller may make a minute. */
export const MCP_PER_MINUTE = 30;
const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Args = Record<string, unknown>;
/** The person whose approval the assistant is acting on. */
export type McpCaller = { did: string; handle: string | null; scope: readonly AgentScope[]; /** Runs the site: may read its usage numbers. */ admin: boolean };
export type McpDeps = {
  db: Db;
  /** The site's address, for links in answers. */
  siteUrl: string;
  caller: McpCaller;
  /** Tag counts change rarely: the caller may keep them. */
  tagCounts?: () => Promise<TagCounts>;
  /** The caller's own repository session, for writing. Throws when they must sign in on the site again. */
  repo?: () => Promise<OAuthSession>;
  /** One pick from nine titles of the caller's library. */
  gridPick?: (media: 'anime' | 'manga', titleIds: number[], seen: number[]) => Promise<GridAnswer>;
  /** The site's usage numbers. Only ever called for an admin. */
  usage?: (by: UsageSpan) => Promise<UsageReport>;
};
/** Something the caller got wrong, said in words the assistant can act on. */
class ToolError extends Error {}

const text = (v: unknown, name: string, max = 200): string => {
  if (typeof v !== 'string' || v.trim() === '') throw new ToolError(`"${name}" is required.`);
  return v.trim().slice(0, max);
};
const optional = (v: unknown, max = 200): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, max) : null);
const whole = (v: unknown, min: number, max: number, fallback: number): number => (typeof v === 'number' && Number.isSafeInteger(v) ? Math.min(Math.max(v, min), max) : fallback);
const mediaOf = (v: unknown): 'anime' | 'manga' | null => (v === 'anime' || v === 'manga' ? v : null);
const short = (t: TitleSummary, site: string, covers?: Map<number, string>) => ({ id: t.id, title: t.title, media: t.media, format: t.format, year: t.year, [t.media === 'anime' ? 'episodes' : 'chapters']: t.total, link: `${site}/title/${t.id}`, cover: covers?.get(t.id) ?? t.cover });
const ranked = (r: RankedTitle, site: string, covers: Map<number, string>) => ({ ...short(r.title, site, covers), people: r.readers, peakFictionAverage: r.average });

async function personOf(db: Db, raw: unknown) {
  const handle = text(raw, 'handle').replace(/^@/, '');
  const person = await findPerson(db, handle);
  if (!person) throw new ToolError(`Nobody with the handle "${handle}" has used Peak Fiction. Check the spelling: it looks like name.bsky.social.`);
  return person;
}
/** The person asked about, or the caller when no handle is given. */
async function subjectOf(deps: McpDeps, raw: unknown): Promise<{ did: string; handle: string | null; own: boolean }> {
  if (raw === undefined || raw === null || raw === '') return { did: deps.caller.did, handle: deps.caller.handle, own: true };
  const person = await personOf(deps.db, raw);
  return { did: person.did, handle: person.handle, own: person.did === deps.caller.did };
}
const ownerRef = (o: { did: string; handle: string | null }): string => o.handle ?? o.did;
const listLink = (site: string, owner: { did: string; handle: string | null }, rkey: string): string => `${site}/list/${ownerRef(owner)}/${rkey}`;
const listOut = (l: ListDetail, site: string, covers: Map<number, string>) => ({
  list: l.rkey, name: l.name, description: l.description, hidden: l.hidden, updatedAt: l.updatedAt, shareLink: listLink(site, l.owner, l.rkey),
  titles: l.items.map((t) => ({ ...short(t, site, covers), note: l.notes[t.id] ?? null })),
});
const listKey = (v: unknown): string => {
  const key = text(v, 'list', 40);
  if (!isListKey(key)) throw new ToolError('"list" must be a list id, as get_lists returns it.');
  return key;
};
/** The titles of a list as an assistant sends them: ids in order, each with an optional note. */
function listTitles(raw: unknown): { titleIds: number[]; notes: Record<number, string> } {
  if (!Array.isArray(raw)) throw new ToolError('"titles" must be a list of { id, note } objects, in the order they should appear.');
  if (raw.length > MAX_LIST_ITEMS) throw new ToolError(`A list holds at most ${MAX_LIST_ITEMS} titles.`);
  const titleIds: number[] = [];
  const notes: Record<number, string> = {};
  for (const item of raw) {
    const id = typeof item === 'number' ? item : typeof item === 'object' && item !== null && 'id' in item ? (item as { id: unknown }).id : null;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) throw new ToolError('Each title needs an "id": a title id from search_titles or browse_titles.');
    titleIds.push(id);
    const note = typeof item === 'object' && item !== null && 'note' in item ? (item as { note: unknown }).note : undefined;
    // An empty note is sent on, so that it removes the one that was there.
    if (typeof note === 'string') notes[id] = note;
  }
  return { titleIds, notes };
}
async function repoOf(deps: McpDeps): Promise<OAuthSession> {
  if (!deps.repo) throw new ToolError('Writing is not available here.');
  try {
    return await deps.repo();
  } catch {
    throw new ToolError(`The sign-in on Peak Fiction has expired. Ask the person to sign in again at ${deps.siteUrl}, then retry.`);
  }
}
const titleList: Json = { type: 'array', description: `The titles in the order they should appear, at most ${MAX_LIST_ITEMS}.`, items: { type: 'object', properties: { id: { type: 'integer', description: 'A title id.' }, note: { type: 'string', description: `A line shown beside this title, up to ${MAX_NOTE} characters.` } }, required: ['id'] } };

export type Tool = {
  name: string; title: string; description: string; inputSchema: Json;
  /** write: changes the caller's own account, and needs the write permission. admin: only for the accounts that run the site. */
  needs?: 'write' | 'admin';
  /** Removes something that cannot be brought back. */
  destructive?: boolean;
  run: (deps: McpDeps, args: Args) => Promise<Json>;
};
export const TOOLS: Tool[] = [
  {
    name: 'search_titles',
    title: 'Search anime and manga',
    description: 'Finds anime and manga by name, in any language, forgiving typos. Returns ids to use with the other tools, each with a cover image link. A work that exists as both an anime and a manga comes back as one result with both.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'A name or part of one.' }, media: { type: 'string', enum: ['anime', 'manga'], description: 'Only this kind.' } }, required: ['query'] },
    async run({ db, siteUrl }, args) {
      const query = text(args.query, 'query', MAX_QUERY);
      if (query.length < MIN_QUERY) throw new ToolError(`"query" needs at least ${MIN_QUERY} characters.`);
      const only = mediaOf(args.media);
      const groups = await searchTitles(db, query, { limit: 12 });
      const covers = await largeCovers(db, groups.flatMap((g) => g.entries.map((e) => e.id)));
      return groups
        .map((g) => ({ work: g.title, versions: g.entries.filter((e) => !only || e.media === only).map((e) => ({ id: e.id, media: e.media, format: e.format, title: e.title, year: e.year, link: `${siteUrl}/title/${e.id}`, cover: covers.get(e.id) ?? null })) }))
        .filter((g) => g.versions.length > 0);
    },
  },
  {
    name: 'get_title',
    title: 'Details of one title',
    description: 'Everything the catalog knows about one anime or manga: names, a full-size cover link, what it is about, length, status, start and end dates, season, genres, whether it is tagged ecchi, ratings on other sites, what people on Peak Fiction scored it, and related titles such as sequels and the manga or anime version. The catalog has no date for the next episode and no links to episodes.',
    inputSchema: { type: 'object', properties: { id: { type: 'integer', description: 'The title id, from search_titles, browse_titles or a library.' } }, required: ['id'] },
    async run({ db, siteUrl }, args) {
      if (typeof args.id !== 'number' || !Number.isSafeInteger(args.id) || args.id < 1) throw new ToolError('"id" must be a title id, a whole number.');
      const t = await getTitleDetail(db, args.id);
      if (!t || t.adult) throw new ToolError(`There is no title with the id ${args.id}.`);
      const [found, here] = await Promise.all([findTitlesById(db, t.id, t.media), peakScore(db, t.id)]);
      return {
        ...short(t, siteUrl), cover: t.coverLarge ?? t.cover, link: `${siteUrl}${t.path}`, englishTitle: t.englishTitle, otherTitles: t.otherTitles.slice(0, 8), status: t.status,
        startDate: found?.startDate ?? null, endDate: found?.endDate ?? null, season: found?.season ?? null,
        ...(t.media === 'anime' && !found?.startDate ? { datesNote: 'The catalog has no exact dates for anime, only the season and year. Do not guess a day.' } : {}),
        ...(t.status === 'upcoming' ? { ratingsNote: 'Not out yet, so it has no ratings.' } : {}),
        description: t.description, genres: t.genres, tags: t.tags.slice(0, 20), adult: false, ecchi: [...t.genres, ...t.tags].some((g) => g.toLowerCase() === 'ecchi'),
        credits: t.credits.slice(0, 8), ratings: t.ratings, peakFiction: { people: here.people, scores: here.ratings, average: here.average },
        related: t.related.slice(0, 15).map((r) => ({ id: r.title.id, title: r.title.title, media: r.title.media, relation: r.relation })),
      };
    },
  },
  {
    name: 'browse_titles',
    title: 'Browse the catalog',
    description: 'Lists titles that fit every filter given: a season, what is upcoming, a genre, a tag, a studio, a format or a status. Sorted by how widely known they are, or by their average score on other sites (among the 1,500 best known that fit, so a title with three votes cannot top the list). Each comes with a full-size cover link, its dates, its score and whether it is tagged ecchi. Adult (18+) titles are never returned. Use it for top tens and seasonal lists.',
    inputSchema: {
      type: 'object',
      properties: {
        media: { type: 'string', enum: ['anime', 'manga'], description: 'Default anime.' },
        season: { type: 'string', enum: ['winter', 'spring', 'summer', 'fall'], description: 'An anime season. Needs year. Winter is January to March.' },
        year: { type: 'integer', description: 'The year it started.' },
        status: { type: 'string', enum: ['upcoming', 'ongoing', 'finished', 'releasing', 'completed', 'hiatus', 'cancelled'], description: 'Anime: upcoming, ongoing, finished. Manga: upcoming, releasing, completed, hiatus, cancelled.' },
        format: { type: 'string', enum: ['tv', 'movie', 'ova', 'ona', 'special', 'manga', 'manhwa', 'manhua', 'novel', 'oel'], description: 'Anime: tv, movie, ova, ona, special. Manga: manga, manhwa, manhua, novel, oel.' },
        genre: { type: 'string', description: 'A genre, such as romance or sci-fi.' },
        tag: { type: 'string', description: 'A finer label, such as time travel or isekai.' },
        studio: { type: 'string', description: 'A studio name exactly as get_title shows it in credits, such as MAPPA.' },
        exclude_ecchi: { type: 'boolean', description: 'Leave out titles tagged ecchi.' },
        sort: { type: 'string', enum: [...FIND_SORTS], description: 'Default popularity.' },
        limit: { type: 'integer', description: 'How many, up to 50. Default 20.' },
        offset: { type: 'integer', description: 'Pass the "next" of the answer before to get more.' },
      },
    },
    async run({ db, siteUrl }, args) {
      const media = mediaOf(args.media) ?? 'anime';
      const year = typeof args.year === 'number' && Number.isSafeInteger(args.year) && args.year > 1900 && args.year < 2200 ? args.year : null;
      const season = typeof args.season === 'string' && ['winter', 'spring', 'summer', 'fall'].includes(args.season) ? args.season : null;
      if (season && !year) throw new ToolError('"season" needs "year" as well.');
      if (season && media !== 'anime') throw new ToolError('Only anime has seasons.');
      const sort = FIND_SORTS.find((x) => x === args.sort) ?? 'popularity';
      const page = await findTitles(db, {
        media, season: season && year ? { season, year } : null, year, status: optional(args.status, 20), format: optional(args.format, 20), genre: optional(args.genre, 60), tag: optional(args.tag, 60),
        studio: optional(args.studio, 120), noEcchi: args.exclude_ecchi === true, sort, limit: whole(args.limit, 1, 50, 20), offset: whole(args.offset, 0, 100_000, 0),
      });
      return {
        sortedBy: sort,
        titles: page.items.map((i) => ({ ...short(i.title, siteUrl), cover: i.coverLarge ?? i.title.cover, status: i.status, startDate: i.startDate, endDate: i.endDate, season: i.season, scoreOnOtherSites: i.score, adult: false, ecchi: i.ecchi })),
        next: page.next,
      };
    },
  },
  {
    name: 'get_stats',
    title: 'What people on Peak Fiction add and rate',
    description: 'Totals from Peak Fiction itself: the titles added to the most libraries in the last seven days, the best scored in those days, and the all-time most added and the titles with the most 10s. Each with how many people and the Peak Fiction average score. Nobody is named. With few members the numbers are small: say so when you quote them.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', description: 'How many in each list, up to 25. Default 10.' } } },
    async run({ db, siteUrl }, args) {
      const limit = whole(args.limit, 1, 25, 10);
      const [week, popular, peak] = await Promise.all([weekStats(db, limit), listPopular(db, limit), listPeak(db, limit)]);
      const covers = await largeCovers(db, [...week.mostAdded, ...week.highestRated, ...popular, ...peak].map((r) => r.title.id));
      const out = (rows: RankedTitle[]) => rows.map((r) => ranked(r, siteUrl, covers));
      return {
        thisWeek: { since: week.since, mostAdded: out(week.mostAdded), highestRated: out(week.highestRated), highestRatedNeeds: `${week.minScores} or more scores in the week` },
        allTime: { mostAdded: out(popular), mostTens: out(peak) },
      };
    },
  },
  {
    name: 'get_library',
    title: "A person's library",
    description: "What someone tracks on Peak Fiction: each title with its status, progress (episodes watched or chapters read), their score out of 10 and their review. Most recently updated first. Also returns how many titles they have in each status. Without a handle it reads the library of the person who connected you.",
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Their handle, such as name.bsky.social. Leave out for the person who connected you.' },
        status: { type: 'string', enum: [...STATUSES], description: 'Only titles in this status. inProgress means watching or reading now.' },
        media: { type: 'string', enum: ['anime', 'manga'] },
        scored_only: { type: 'boolean', description: 'Only titles they gave a score.' },
        limit: { type: 'integer', description: 'How many to return, up to 300. Default 100.' },
      },
    },
    async run(deps, args) {
      const { db, siteUrl } = deps;
      const person = await subjectOf(deps, args.handle);
      const all = await listLibrary(db, person.did, { publicView: true });
      const only = mediaOf(args.media);
      const status = isStatus(args.status) ? args.status : null;
      const limit = whole(args.limit, 1, 300, 100);
      const picked = all.filter((i) => (!only || i.title.media === only) && (!status || i.entry.status === status) && (args.scored_only !== true || i.entry.score !== null));
      const counts: Record<string, number> = {};
      for (const i of all) counts[i.entry.status] = (counts[i.entry.status] ?? 0) + 1;
      const shown = picked.slice(0, limit);
      const covers = await largeCovers(db, shown.map((i) => i.title.id));
      return {
        handle: person.handle, total: all.length, byStatus: counts, matching: picked.length,
        items: shown.map((i) => ({ ...short(i.title, siteUrl, covers), status: i.entry.status, progress: i.entry.progress, score: i.entry.score, review: i.entry.review, updatedAt: i.entry.updatedAt })),
      };
    },
  },
  {
    name: 'get_recommendations',
    title: 'What to watch or read next',
    description: "Peak Fiction's own picks for a person, worked out from the scores in their library: titles they do not have yet, each with the reason it was picked. With too few scores it returns widely loved titles instead, and says so. Without a handle it returns picks for the person who connected you.",
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Their handle. Leave out for the person who connected you.' },
        media: { type: 'string', enum: ['anime', 'manga'], description: 'Default anime.' },
        genre: { type: 'string', enum: [...PICK_GENRES] },
        finished_only: { type: 'boolean', description: 'Only titles that have ended.' },
        limit: { type: 'integer', description: 'How many, up to 30. Default 10.' },
      },
    },
    async run(deps, args) {
      const { db, siteUrl, tagCounts } = deps;
      const person = await subjectOf(deps, args.handle);
      const media = mediaOf(args.media) ?? 'anime';
      const genre = PICK_GENRES.find((g) => g === args.genre) ?? null;
      const limit = whole(args.limit, 1, 30, 10);
      const counts = await (tagCounts ? tagCounts() : loadTagCounts(db));
      const { order, stage, signals, needed } = await recommendOrder(db, person.did, { media, genre, finished: args.finished_only === true }, counts);
      const picks = await picksAt(db, order, 0, limit);
      const covers = await largeCovers(db, picks.map((p) => p.title.id));
      return {
        basedOn: stage === 'tuned' ? `their ${signals} scored or finished titles` : `widely loved titles: they have ${signals} of the ${needed} scores needed for personal picks`,
        picks: picks.map((p) => ({ ...short(p.title, siteUrl, covers), reason: p.reason, description: p.description, sharedWithTheirTaste: p.shared, ratedElsewhere: p.outside })),
      };
    },
  },
  {
    name: 'get_lists',
    title: "A person's lists",
    description: 'The lists someone has made, newest change first: each with its id, name, description, how many titles it holds and its share link. Without a handle it returns the lists of the person who connected you, hidden ones included.',
    inputSchema: { type: 'object', properties: { handle: { type: 'string', description: 'Their handle. Leave out for the person who connected you.' } } },
    async run(deps, args) {
      const person = await subjectOf(deps, args.handle);
      const lists = await listListsOf(deps.db, person.did, { publicView: !person.own });
      return { handle: person.handle, lists: lists.map((l) => ({ list: l.rkey, name: l.name, description: l.description, hidden: l.hidden, titles: l.count, updatedAt: l.updatedAt, shareLink: listLink(deps.siteUrl, person, l.rkey) })) };
    },
  },
  {
    name: 'get_list',
    title: 'One list',
    description: 'A list with its titles in order, the note beside each, cover links and the share link.',
    inputSchema: { type: 'object', properties: { list: { type: 'string', description: 'The list id, from get_lists.' }, handle: { type: 'string', description: 'Whose list it is. Leave out for the person who connected you.' } }, required: ['list'] },
    async run(deps, args) {
      const person = await subjectOf(deps, args.handle);
      const found = await getList(deps.db, person.did, listKey(args.list), { publicView: !person.own });
      if (!found) throw new ToolError('There is no such list.');
      return listOut(found, deps.siteUrl, await largeCovers(deps.db, found.items.map((t) => t.id)));
    },
  },
  {
    name: 'create_list',
    title: 'Create a list',
    needs: 'write',
    description: 'Makes a new list in the account of the person who connected you, and returns it with its share link. It is public at once unless hidden is true, and it appears in the feed of people who follow them.',
    inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'Up to 100 characters.' }, description: { type: 'string', description: 'Up to 1,000 characters.' }, titles: titleList, hidden: { type: 'boolean', description: 'True keeps it off their profile and out of the feed.' } }, required: ['name', 'titles'] },
    async run(deps, args) {
      const input = parseListInput({ name: args.name, description: args.description, hidden: args.hidden, ...listTitles(args.titles) });
      const made = await createList(deps.db, await repoOf(deps), input);
      return listOut(made, deps.siteUrl, await largeCovers(deps.db, made.items.map((t) => t.id)));
    },
  },
  {
    name: 'update_list',
    title: 'Change a list',
    needs: 'write',
    description: 'Changes one of the lists of the person who connected you: its name, description, whether it is hidden, or its titles. Anything left out stays as it is. "titles" replaces the whole list, so send every title in the order wanted: that is how to add, remove, reorder and change notes. Returns the list as it now is.',
    inputSchema: { type: 'object', properties: { list: { type: 'string', description: 'The list id, from get_lists.' }, name: { type: 'string' }, description: { type: 'string', description: 'An empty text removes it.' }, titles: titleList, hidden: { type: 'boolean' } }, required: ['list'] },
    async run(deps, args) {
      const titles = args.titles === undefined ? {} : listTitles(args.titles);
      const saved = await updateList(deps.db, await repoOf(deps), listKey(args.list), (current) => parseListInput({ name: args.name, description: args.description, hidden: args.hidden, ...titles }, current));
      return listOut(saved, deps.siteUrl, await largeCovers(deps.db, saved.items.map((t) => t.id)));
    },
  },
  {
    name: 'delete_list',
    title: 'Delete a list',
    needs: 'write',
    destructive: true,
    description: 'Deletes one of the lists of the person who connected you. It cannot be brought back, and its share link stops working. Only do this when they asked for it by name.',
    inputSchema: { type: 'object', properties: { list: { type: 'string', description: 'The list id, from get_lists.' } }, required: ['list'] },
    async run(deps, args) {
      const key = listKey(args.list);
      const found = await getList(deps.db, deps.caller.did, key);
      if (!found) throw new ToolError('There is no such list.');
      await deleteList(deps.db, await repoOf(deps), key);
      return { deleted: found.name };
    },
  },
  {
    name: 'suggest_from_3x3',
    title: 'One pick from nine favourites',
    description: `Give nine titles and get one suggestion with the reason for it. The nine can be any titles of the catalog, all anime or all manga; they need not be in anyone's library. Pass earlier suggestions in "seen" to get a different one. There is no page for a 3x3 to link to: the link returned is the suggested title's page.`,
    inputSchema: { type: 'object', properties: { media: { type: 'string', enum: ['anime', 'manga'], description: 'Default anime.' }, titles: { type: 'array', items: { type: 'integer' }, description: 'Nine different title ids.' }, seen: { type: 'array', items: { type: 'integer' }, description: 'Ids already suggested for these nine.' } }, required: ['titles'] },
    async run(deps, args) {
      if (!deps.gridPick) throw new ToolError('The 3x3 is not available here.');
      const ids = (v: unknown, max: number): number[] => (Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x > 0).slice(0, max) : []);
      const nine = ids(args.titles, GRID_SIZE);
      if (new Set(nine).size !== GRID_SIZE) throw new ToolError(`"titles" must be ${GRID_SIZE} different title ids.`);
      const answer = await deps.gridPick(mediaOf(args.media) ?? 'anime', nine, ids(args.seen, 200));
      if (!answer.pick) return { suggestion: null, chosenBy: null, note: 'Nothing is left to suggest for these nine.' };
      const covers = await largeCovers(deps.db, [answer.pick.title.id]);
      return { suggestion: { ...short(answer.pick.title, deps.siteUrl, covers), reason: answer.pick.reason, description: answer.pick.description, ratedElsewhere: answer.pick.outside }, chosenBy: answer.model === 'peak' ? "Peak Fiction's own ranking" : 'an AI model, from a shortlist Peak Fiction made', note: null };
    },
  },
  {
    name: 'get_admin_report',
    title: 'How Peak Fiction is doing',
    needs: 'admin',
    description: 'For the people who run Peak Fiction only: members joined, active and returning per period, the sign-up funnel, how much each feature is used, retention by the week people joined, the strongest members, and sign-ups by where people came from (the ?ref= tag on the link that brought them). Private: do not post these numbers anywhere.',
    inputSchema: { type: 'object', properties: { by: { type: 'string', enum: [...USAGE_SPANS], description: 'The length of one period. Default week.' } } },
    async run(deps, args) {
      if (!deps.caller.admin || !deps.usage) throw new ToolError('Unknown tool: get_admin_report');
      const report = await deps.usage(isUsageSpan(args.by) ? args.by : 'week');
      return { signUpsByLinkTag: report.sources, ...report } as unknown as Json;
    },
  },
];

/** The dates and season of one title, read the same way browse_titles reads them. */
async function findTitlesById(db: Db, id: number, media: 'anime' | 'manga') {
  const [row] = await db.select({ startDate: schema.title.startDate, endDate: schema.title.endDate, season: schema.title.season, year: schema.title.year }).from(schema.title).where(eq(schema.title.id, id));
  return row ? { startDate: row.startDate, endDate: row.endDate, season: media === 'anime' && row.season && row.year ? `${row.season} ${row.year}` : null } : null;
}

/** The tools this caller may see: the admin ones do not exist for anyone else, and the writing ones need the permission. */
export const toolsFor = (caller: McpCaller): Tool[] => TOOLS.filter((t) => (t.needs === 'admin' ? caller.admin : t.needs === 'write' ? caller.scope.includes('write') : true));

const instructions = (deps: McpDeps): string =>
  `Peak Fiction tracks anime and manga. You are connected as ${deps.caller.handle ?? 'a signed-in member'}: tools that take a handle read that person's account when the handle is left out, and tools that change something only ever change that account. Titles are referred to by their numeric id; link to one as ${deps.siteUrl}/title/ID. Scores are out of 10. Adult (18+) titles are never returned, except ones that person already put on a list of their own.`;

type Reply = { status: number; body: Json | null };
const fail = (id: Json, code: number, message: string): Json => ({ jsonrpc: '2.0', id, error: { code, message } });

async function answer(deps: McpDeps, msg: unknown): Promise<Json | null> {
  if (typeof msg !== 'object' || msg === null || Array.isArray(msg)) return fail(null, -32600, 'Not a JSON-RPC message');
  const m = msg as Record<string, unknown>;
  const id = (typeof m.id === 'string' || typeof m.id === 'number' ? m.id : null) as Json;
  if (m.jsonrpc !== '2.0' || typeof m.method !== 'string') return m.method === undefined ? null : fail(id, -32600, 'Not a JSON-RPC 2.0 request');
  // A message without an id is a notification: nothing is sent back.
  if (m.id === undefined) return null;
  const params = (typeof m.params === 'object' && m.params !== null ? m.params : {}) as Record<string, unknown>;
  const ok = (result: Json): Json => ({ jsonrpc: '2.0', id, result });
  switch (m.method) {
    case 'initialize': {
      const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
      return ok({ protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0]!, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'peak-fiction', title: 'Peak Fiction', version: '1.0.0' }, instructions: instructions(deps) });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: toolsFor(deps.caller).map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: t.needs !== 'write', destructiveHint: t.destructive === true, openWorldHint: false } })) });
    case 'tools/call': {
      const tool = toolsFor(deps.caller).find((t) => t.name === params.name);
      if (!tool) return fail(id, -32602, `Unknown tool: ${String(params.name)}`);
      const args = (typeof params.arguments === 'object' && params.arguments !== null ? params.arguments : {}) as Args;
      try {
        return ok({ content: [{ type: 'text', text: JSON.stringify(await tool.run(deps, args)) }] });
      } catch (error) {
        // A tool that fails answers in words, so the assistant can correct itself. Ours are said plainly; others are not leaked.
        const said = error instanceof ToolError || error instanceof InputError || error instanceof NotFoundError || error instanceof GridError || error instanceof NeedsNewSignInError;
        if (!said) console.error('mcp tool failed', tool.name, error);
        return ok({ content: [{ type: 'text', text: said ? error.message : 'Peak Fiction could not answer that just now. Try again in a moment.' }], isError: true });
      }
    }
    default:
      return fail(id, -32601, `Method not found: ${m.method}`);
  }
}

/** Answers one POST to the MCP endpoint. `raw` is the request body as text. */
export async function handleMcp(deps: McpDeps, raw: string): Promise<Reply> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 400, body: fail(null, -32700, 'Parse error') };
  }
  if (Array.isArray(parsed)) {
    if (parsed.length === 0 || parsed.length > MCP_BATCH_MAX) return { status: 400, body: fail(null, -32600, 'A batch holds 1 to 5 messages') };
    // One after another: a batch must not take the database's whole attention.
    const out: Json[] = [];
    for (const m of parsed) {
      const r = await answer(deps, m);
      if (r !== null) out.push(r);
    }
    return out.length === 0 ? { status: 202, body: null } : { status: 200, body: out };
  }
  const one = await answer(deps, parsed);
  return one === null ? { status: 202, body: null } : { status: 200, body: one };
}
