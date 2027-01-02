// The one way the screens talk to the server. Each app makes a client that
// knows where the API is and how it proves who is asking.
import { parseSearchResponse } from '../screens/search/types';
import type { SearchGroup } from '../screens/search/types';
import { STATUSES } from '../components/Status/status';
import type { Status } from '../components/Status/status';
import { arr, bool, nullable, num, obj, str } from './check';
import { challenge, pastChallenge, browsePage, showcase, recommendations, gridAnswer, aiUse, feedList, newsItem, pickedTitle } from './types';
import { agentConnection, connectRequest, crunchyPreview, libraryFacts, titlePeek, usageReport } from './types';
import type { AgentConnection, ConnectRequest } from './types';
import type { CrunchyPreview, LibraryPage, NewsItem, TitlePeek, UsageReport, UsageSpan } from './types';
import type { Challenge, PastChallenge, BrowsePage, Showcase, Recommendations, GridAnswer, AiUse, FeedList, PickedTitle } from './types';
import { activity, community, dataSource, entry, libraryItem, listDetail, listSummary, rankedTitle, sharedEntry, titleDetail, titleSummary, viewer } from './types';
import type { Community, ListDetail, ListPatch, ListSummary, SharedEntry } from './types';
import type { Activity, DataSource, Entry, EntryInput, ImportResult, LibraryItem, RankedTitle, TitleDetail, TitleSummary, Viewer } from './types';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export type ClientOptions = {
  /** '' in the browser (same site). The API's address in the phone app. */
  baseUrl: string;
  /** Phone app: the stored session token. Browsers use a cookie instead. */
  token?: () => string | null;
};

export type Client = ReturnType<typeof createClient>;

export function createClient({ baseUrl, token }: ClientOptions) {
  async function call(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal; /** Finish sending even if the page is closed meanwhile. */ keepalive?: boolean } = {}): Promise<unknown> {
    const headers: Record<string, string> = {};
    const bearer = token?.();
    if (bearer) headers.authorization = `Bearer ${bearer}`;
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), signal: init.signal, credentials: 'same-origin', ...(init.keepalive ? { keepalive: true } : {}) });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      throw new ApiError(0, 'Could not reach Peak Fiction. Check your connection.');
    }
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const message = typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string' ? body.error : 'Something went wrong';
      throw new ApiError(res.status, message);
    }
    return body;
  }

  // The server saves a slice per request and says where to continue, so a big list never hits a time limit.
  const slice = obj<ImportResult & { next: number | null }>({ found: num, matched: num, saved: num, failed: num, unmatched: arr(str), next: nullable(num) });
  async function importInSlices(path: string, body: Record<string, unknown>): Promise<ImportResult> {
    let saved = 0;
    let failed = 0;
    let offset = 0;
    for (let round = 0; round < 400; round++) {
      const part = slice(await call(path, { method: 'POST', body: { ...body, offset } }));
      saved += part.saved;
      failed += part.failed;
      if (part.next === null) return { found: part.found, matched: part.matched, saved, failed, unmatched: part.unmatched };
      offset = part.next;
    }
    throw new Error('The import did not finish. Try again.');
  }

  return {
    async me(): Promise<Viewer | null> {
      return obj({ viewer: nullable(viewer) })(await call('/api/me')).viewer;
    },
    /** Who is signed in, and whether they run the site. */
    async who(): Promise<{ viewer: Viewer | null; admin: boolean }> {
      const body = await call('/api/me');
      return { viewer: obj({ viewer: nullable(viewer) })(body).viewer, admin: typeof body === 'object' && body !== null && 'admin' in body && body.admin === true };
    },
    /** How the site is used. Only answers for the accounts that run it. */
    async usage(by: UsageSpan): Promise<UsageReport> {
      return usageReport(await call(`/api/admin/usage?by=${by}`));
    },
    /** Counts one share: where it went and what kind of page it was. Never holds anything up, and a failure is ignored. */
    shared(where: 'bluesky' | 'x' | 'copy', what: string): void {
      void call('/api/usage', { method: 'POST', body: { event: 'share', where, what } }).catch(() => {});
    },
    async search(query: string, signal?: AbortSignal): Promise<{ groups: SearchGroup[]; people: Viewer[]; library: Map<number, Status> }> {
      const body = await call(`/api/search?q=${encodeURIComponent(query)}`, { signal });
      const library = new Map<number, Status>();
      const raw = typeof body === 'object' && body !== null && 'library' in body && typeof body.library === 'object' && body.library !== null ? body.library : {};
      for (const [id, status] of Object.entries(raw)) {
        if ((STATUSES as readonly string[]).includes(String(status))) library.set(Number(id), status as Status);
      }
      // Older servers do not send people.
      const people = typeof body === 'object' && body !== null && 'people' in body && Array.isArray(body.people) ? arr(viewer)(body.people) : [];
      return { groups: parseSearchResponse(body), people, library };
    },
    async title(id: number): Promise<{ title: TitleDetail; entry: Entry | null }> {
      return obj({ title: titleDetail, entry: nullable(entry) })(await call(`/api/titles/${id}`));
    },
    async saveEntry(id: number, input: EntryInput): Promise<Entry> {
      return obj({ entry })(await call(`/api/titles/${id}/entry`, { method: 'PUT', body: input, keepalive: true })).entry;
    },
    async removeEntry(id: number): Promise<void> {
      await call(`/api/titles/${id}/entry`, { method: 'DELETE', keepalive: true });
    },
    /** One page of someone's public library, by handle or account id, with who they are and their lists. */
    async person(ref: string, opts: { status?: Status | null; offset?: number } = {}): Promise<LibraryPage & { person: Viewer; lists: ListSummary[] }> {
      const query = [opts.status ? `status=${opts.status}` : '', opts.offset ? `offset=${opts.offset}` : ''].filter(Boolean).join('&');
      return obj({ person: viewer, items: arr(libraryItem), lists: arr(listSummary), next: nullable(num), facts: libraryFacts })(await call(`/api/people/${encodeURIComponent(ref)}${query ? `?${query}` : ''}`));
    },
    /** The signed-in person's lists. With a title id, also which of them hold that title. */
    async lists(titleId?: number): Promise<{ lists: ListSummary[]; holding: string[] }> {
      return obj({ lists: arr(listSummary), holding: arr(str) })(await call(`/api/lists${titleId ? `?title=${titleId}` : ''}`));
    },
    /** Titles that would sit well on one of the signed-in person's lists. `version` changes when the list does. */
    async listSuggestions(rkey: string, version?: number): Promise<PickedTitle[]> {
      return obj({ picks: arr(pickedTitle) })(await call(`/api/lists/me/${encodeURIComponent(rkey)}/suggest${version ? `?v=${version}` : ''}`)).picks;
    },
    /** Public lists made lately, for the feed. */
    async feedLists(mine?: 'ranked' | 'following'): Promise<FeedList[]> {
      return obj({ lists: arr(feedList) })(await call(`/api/feed/lists${mine ? `?mine=${mine === 'following' ? 'following' : '1'}` : ''}`)).lists;
    },
    /** What came out for the titles the signed-in person follows. */
    /** The text to paste into an AI agent to connect it to Peak Fiction, and where its skill file is. */
    async agentGuide(handle?: string | null): Promise<{ prompt: string; skillUrl: string }> {
      return obj({ prompt: str, skillUrl: str })(await call(`/api/agent${handle ? `?handle=${encodeURIComponent(handle)}` : ''}`));
    },
    /** The assistants the signed-in person has approved. */
    async agentConnections(): Promise<AgentConnection[]> {
      return obj({ connections: arr(agentConnection) })(await call('/api/connect/connections')).connections;
    },
    async endAgentConnection(id: string): Promise<void> {
      await call(`/api/connect/connections?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    /** What an assistant is asking for, for the approval page. `query` is what it sent the browser with. */
    async connectRequest(query: string): Promise<ConnectRequest> {
      return connectRequest(await call(`/api/connect/request?${query}`));
    },
    /** The person's answer. Returns where the browser goes next: back to the assistant. */
    async connectAnswer(query: string, allow: boolean): Promise<string> {
      return obj({ redirect: str })(await call('/api/connect/request', { method: 'POST', body: { query, allow } })).redirect;
    },
    async news(): Promise<NewsItem[]> {
      return obj({ items: arr(newsItem) })(await call('/api/news')).items;
    },
    async createList(input: { name: string; description?: string | null; hidden?: boolean; titleIds?: number[] }): Promise<ListDetail> {
      return obj({ list: listDetail })(await call('/api/lists', { method: 'POST', body: input })).list;
    },
    /** Anyone's list, by its owner's handle or account id. `mine` says whether the signed-in person owns it. */
    async list(owner: string, rkey: string): Promise<{ list: ListDetail; mine: boolean }> {
      return obj({ list: listDetail, mine: bool })(await call(`/api/lists/${encodeURIComponent(owner)}/${encodeURIComponent(rkey)}`));
    },
    /** Changes one of the signed-in person's own lists. Fields left out stay as they are. */
    async updateList(rkey: string, patch: ListPatch): Promise<ListDetail> {
      return obj({ list: listDetail })(await call(`/api/lists/me/${encodeURIComponent(rkey)}`, { method: 'PUT', body: patch })).list;
    },
    async deleteList(rkey: string): Promise<void> {
      await call(`/api/lists/me/${encodeURIComponent(rkey)}`, { method: 'DELETE' });
    },
    /** Puts a title on one of the signed-in person's lists, or takes it off. */
    async setOnList(rkey: string, titleId: number, on: boolean): Promise<ListDetail> {
      return obj({ list: listDetail })(await call(`/api/lists/me/${encodeURIComponent(rkey)}/items`, { method: 'POST', body: { titleId, op: on ? 'add' : 'remove' } })).list;
    },
    /** This year's challenge: your goal and progress, and everyone else's. */
    async challenge(fresh?: number): Promise<Challenge> {
      return challenge(await call(`/api/challenge${fresh ? `?fresh=${fresh}` : ''}`));
    },
    /** The signed-in person's challenges from earlier years, newest first. */
    async pastChallenges(): Promise<PastChallenge[]> {
      return obj({ years: arr(pastChallenge) })(await call('/api/challenge/past')).years;
    },
    /** Sets this year's goal. 0 for a side means no goal there; both 0 leaves the challenge. */
    async setGoal(goal: { anime: number; manga: number }): Promise<Challenge> {
      return challenge(await call('/api/challenge', { method: 'PUT', body: goal }));
    },
    /** What everyone made of a title. */
    async community(id: number, fresh?: number): Promise<Community> {
      return community(await call(`/api/titles/${id}/community${fresh ? `?fresh=${fresh}` : ''}`));
    },
    /** One person's score and review of one title. */
    async review(owner: string, titleId: number): Promise<SharedEntry> {
      return sharedEntry(await call(`/api/reviews/${encodeURIComponent(owner)}/${titleId}`));
    },
    /** The whole library at once. Heavy: only for screens that sort and search all of it. Lists should use `libraryPage`. */
    async library(only?: { media: 'anime' | 'manga' }): Promise<LibraryItem[]> {
      return obj({ items: arr(libraryItem) })(await call(only ? `/api/library?media=${only.media}&known=1` : '/api/library')).items;
    },
    /** One page of the signed-in person's library, newest change first, with the counts shown above it. */
    async libraryPage(opts: { status?: Status | null; offset?: number; limit?: number } = {}): Promise<LibraryPage> {
      const query = ['page=1', opts.status ? `status=${opts.status}` : '', opts.offset ? `offset=${opts.offset}` : '', opts.limit ? `limit=${opts.limit}` : ''].filter(Boolean).join('&');
      return obj({ items: arr(libraryItem), next: nullable(num), facts: libraryFacts })(await call(`/api/library?${query}`));
    },
    /**
     * One page of the feed. `before` is the `next` of the page above it.
     * `fresh` is passed after the person changed something, so they are not shown a cached copy without it.
     */
    async feed(opts: { media?: 'anime' | 'manga'; fresh?: number; before?: string; /** Signed in: `ranked` moves people you follow on Bluesky up, `following` shows only them. */ mine?: 'ranked' | 'following' } = {}): Promise<{ items: Activity[]; next: string | null }> {
      const query = [opts.mine ? `mine=${opts.mine === 'following' ? 'following' : '1'}` : '', opts.media ? `media=${opts.media}` : '', opts.before ? `before=${encodeURIComponent(opts.before)}` : '', opts.fresh ? `fresh=${opts.fresh}` : ''].filter(Boolean).join('&');
      return obj({ items: arr(activity), next: nullable(str) })(await call(`/api/feed${query ? `?${query}` : ''}`));
    },
    /** Widely known titles with covers, for the welcome page. Needs no sign-in. */
    async showcase(): Promise<Showcase> {
      return showcase(await call('/api/showcase'));
    },
    /** Titles that share a tag or a creator, the most widely known first. */
    async browse(by: { tag: string } | { creator: string }, opts: { media: 'anime' | 'manga'; offset?: number }): Promise<BrowsePage> {
      const what = 'tag' in by ? `tag=${encodeURIComponent(by.tag)}` : `creator=${encodeURIComponent(by.creator)}`;
      return browsePage(await call(`/api/browse?${what}&media=${opts.media}${opts.offset ? `&offset=${opts.offset}` : ''}`));
    },
    /** What to watch or read next, ten at a time: pass the last answer's `next` as `offset` for more. `fresh` changes when the library does, so a stale copy is not reused. */
    async recommend(opts: { media: 'anime' | 'manga'; genre?: string | null; finished?: boolean; offset?: number }, fresh?: number): Promise<Recommendations> {
      return recommendations(await call(`/api/recommend?media=${opts.media}${opts.offset ? `&offset=${opts.offset}` : ''}${opts.genre ? `&genre=${encodeURIComponent(opts.genre)}` : ''}${opts.finished ? '&finished=1' : ''}${fresh ? `&fresh=${fresh}` : ''}`));
    },
    /** One pick from nine of the reader's own titles. `seen` are picks already shown for these nine. */
    async grid(media: 'anime' | 'manga', titles: number[], seen: number[]): Promise<GridAnswer> {
      return gridAnswer(await call('/api/grid', { method: 'POST', body: { media, titles, seen } }));
    },
    /** Whether the 3x3's AI pick is on, and how many of today's the reader has used. */
    async gridAi(): Promise<AiUse> {
      return obj({ ai: aiUse })(await call('/api/grid')).ai;
    },
    async discover(fresh?: number): Promise<{ popular: RankedTitle[]; peak: RankedTitle[]; season: { label: string; titles: TitleSummary[] } }> {
      return obj({ popular: arr(rankedTitle), peak: arr(rankedTitle), season: obj({ label: str, titles: arr(titleSummary) }) })(await call(`/api/discover${fresh ? `?fresh=${fresh}` : ''}`));
    },
    async sources(): Promise<DataSource[]> {
      return obj({ sources: arr(dataSource) })(await call('/api/sources')).sources;
    },
    /** The text of a MyAnimeList export file (XML). */
    importMal: (xml: string): Promise<ImportResult> => importInSlices('/api/import/mal', { xml }),
    /** A public AniList list, by username. */
    importAniList: (username: string): Promise<ImportResult> => importInSlices('/api/import/anilist', { username }),
    /** A public Kitsu library, by profile name or profile link. */
    importKitsu: (username: string): Promise<ImportResult> => importInSlices('/api/import/kitsu', { username }),
    /** The few facts the hover card shows for a title. */
    async peek(id: number): Promise<TitlePeek> {
      return titlePeek(await call(`/api/titles/${id}/peek`));
    },
    /** What a Crunchyroll history (collected by the browser extension) would add. Saves nothing. */
    async previewCrunchyroll(groups: unknown): Promise<CrunchyPreview> {
      return crunchyPreview(await call('/api/import/crunchyroll', { method: 'POST', body: { groups } }));
    },
    /** Saves the matches the reader confirmed, a slice per request. */
    async saveCrunchyroll(items: Array<{ titleId: number; status: Status; progress: number; score: number | null }>, onProgress?: (done: number) => void): Promise<{ saved: number; failed: number; skipped: number }> {
      const part = obj({ saved: num, failed: num, skipped: num, next: nullable(num) });
      const total = { saved: 0, failed: 0, skipped: 0 };
      let offset = 0;
      for (let round = 0; round < 400; round++) {
        const got = part(await call('/api/import/crunchyroll/save', { method: 'POST', body: { items, offset } }));
        total.saved += got.saved; total.failed += got.failed; total.skipped += got.skipped;
        if (got.next === null) return total;
        offset = got.next;
        onProgress?.(Math.min(offset, items.length));
      }
      throw new Error('The import did not finish. Try again.');
    },
    async signOut(): Promise<void> {
      await call('/api/oauth/logout', { method: 'POST' });
    },
    /** Phone app: swap the one-time code from sign-in for a session token. */
    /** Phone app: the secret to keep and its fingerprint to send along, asked for before sign-in opens. */
    async appStart(): Promise<{ verifier: string; challenge: string }> {
      return obj({ verifier: str, challenge: str })(await call('/api/oauth/app-start', { method: 'POST' }));
    },
    async exchange(code: string, verifier: string): Promise<string> {
      return obj({ token: str })(await call('/api/oauth/exchange', { method: 'POST', body: { code, verifier } })).token;
    },
  };
}
