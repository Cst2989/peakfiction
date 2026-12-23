// Reads one person's public AniList list, at their own request, through AniList's
// public API. No sign-in: private lists and private entries are never returned.
import { InputError } from './library';
import type { ListItem } from './import';
import type { Media, Status } from './lexicon';

const API = 'https://graphql.anilist.co';
const QUERY = `query ($name: String, $type: MediaType, $chunk: Int) {
  MediaListCollection(userName: $name, type: $type, chunk: $chunk, perChunk: 500) {
    hasNextChunk
    lists { isCustomList entries {
      status progress score(format: POINT_10)
      startedAt { year month day } completedAt { year month day }
      media { id idMal title { romaji english } }
    } }
  }
}`;

const STATUS: Record<string, Status> = { CURRENT: 'inProgress', REPEATING: 'inProgress', PLANNING: 'planned', COMPLETED: 'completed', PAUSED: 'onHold', DROPPED: 'dropped' };
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** AniList names are 2 to 20 letters, digits or underscores. */
export function cleanAniListName(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.trim().replace(/^@/, '') : '';
  if (!/^[A-Za-z0-9_]{2,20}$/.test(name)) throw new InputError('Enter your AniList username, such as frieren_fan.');
  return name;
}

/** AniList dates may miss the day or month. Only a full date is kept. */
function dateOf(v: unknown): string | null {
  if (!isObject(v)) return null;
  const { year, month, day } = v;
  if (typeof year !== 'number' || typeof month !== 'number' || typeof day !== 'number') return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  return year > 1900 && year < 2200 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.toISOString() : null;
}

/** Reads one response. Entries that are malformed are skipped; the same title on two custom lists counts once. */
export function parseAniListPage(body: unknown, media: Media, seen: Set<number> = new Set()): { items: ListItem[]; more: boolean } {
  const collection = isObject(body) && isObject(body.data) ? body.data.MediaListCollection : null;
  if (!isObject(collection)) return { items: [], more: false };
  const items: ListItem[] = [];
  for (const list of Array.isArray(collection.lists) ? collection.lists : []) {
    if (!isObject(list) || !Array.isArray(list.entries)) continue;
    for (const e of list.entries) {
      if (!isObject(e) || !isObject(e.media) || typeof e.media.id !== 'number' || seen.has(e.media.id)) continue;
      const status = typeof e.status === 'string' ? STATUS[e.status] : undefined;
      if (!status) continue;
      seen.add(e.media.id);
      const names = isObject(e.media.title) ? e.media.title : {};
      const score = typeof e.score === 'number' ? Math.round(e.score) : 0;
      const progress = typeof e.progress === 'number' && Number.isInteger(e.progress) && e.progress > 0 ? Math.min(e.progress, 100_000) : 0;
      const ids = [{ site: 'anilist', externalId: String(e.media.id) }];
      if (typeof e.media.idMal === 'number') ids.push({ site: 'myanimelist', externalId: String(e.media.idMal) });
      items.push({
        media,
        ids,
        title: typeof names.english === 'string' && names.english ? names.english : typeof names.romaji === 'string' ? names.romaji : `AniList ${e.media.id}`,
        status,
        progress,
        score: score >= 1 && score <= 10 ? score : null,
        // AniList notes are personal notes, not reviews, so they are not brought over into a public review.
        review: null,
        startedAt: dateOf(e.startedAt),
        finishedAt: dateOf(e.completedAt),
      });
    }
  }
  return { items, more: collection.hasNextChunk === true };
}

/** A person's whole public list, anime then manga. Throws InputError with a message fit to show. */
export async function fetchAniListList(rawName: unknown, fetcher: typeof fetch = fetch): Promise<ListItem[]> {
  const name = cleanAniListName(rawName);
  const all: ListItem[] = [];
  for (const [type, media] of [['ANIME', 'anime'], ['MANGA', 'manga']] as const) {
    const seen = new Set<number>();
    for (let chunk = 1; chunk <= 12; chunk++) {
      let res: Response;
      try {
        res = await fetcher(API, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ query: QUERY, variables: { name, type, chunk } }),
          signal: AbortSignal.timeout(12_000),
        });
      } catch {
        throw new InputError('AniList did not answer. Try again in a minute.');
      }
      if (res.status === 429) throw new InputError('AniList is busy right now. Try again in a minute.');
      if (res.status === 404) throw new InputError(`AniList has no user called ${name}.`);
      const body: unknown = await res.json().catch(() => null);
      const errors = isObject(body) && Array.isArray(body.errors) ? body.errors : [];
      const message = errors.map((e) => (isObject(e) && typeof e.message === 'string' ? e.message : '')).join(' ');
      if (/private/i.test(message)) throw new InputError('That AniList list is private. Make it public in your AniList settings, then try again.');
      if (/not found/i.test(message)) throw new InputError(`AniList has no user called ${name}.`);
      if (!res.ok || errors.length > 0) throw new InputError('AniList could not give us that list. Try again in a minute.');
      const page = parseAniListPage(body, media, seen);
      all.push(...page.items);
      if (!page.more) break;
    }
  }
  return all;
}
