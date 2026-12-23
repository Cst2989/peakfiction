// Reads records of the anime-offline-database (JSON Lines). Pure functions: no I/O.
import type { ExternalIdRow, Incoming } from './write';

// The source mixes a few broad genres into hundreds of fine-grained tags. These are the ones shown as genres.
// Kept in step with drizzle/0008_anime_genres.sql, which marked the rows that were already loaded.
export const ANIME_GENRES: ReadonlySet<string> = new Set(['action', 'adventure', 'comedy', 'drama', 'ecchi', 'fantasy', 'historical', 'horror', 'martial arts', 'mecha', 'music', 'mystery', 'psychological', 'romance', 'sci-fi', 'slice of life', 'sports', 'supernatural', 'thriller', 'tragedy']);

export const AOD = 'aod';

const SITES: Record<string, string> = {
  'myanimelist.net': 'myanimelist',
  'anilist.co': 'anilist',
  'anidb.net': 'anidb',
  'kitsu.app': 'kitsu',
  'kitsu.io': 'kitsu',
  'anime-planet.com': 'anime-planet',
  'anisearch.com': 'anisearch',
  'livechart.me': 'livechart',
  'animenewsnetwork.com': 'ann',
  'simkl.com': 'simkl',
  'notify.moe': 'notify',
  'animecountdown.com': 'animecountdown',
};
/** Which site's id names the record, most widely used first. */
const KEY_ORDER = ['myanimelist', 'anilist', 'anidb', 'kitsu', 'anime-planet', 'anisearch', 'livechart', 'ann', 'simkl', 'notify', 'animecountdown'];

export function externalIdFromUrl(raw: string): ExternalIdRow | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const site = SITES[url.hostname.replace(/^www\./, '')];
  if (!site) return null;
  const externalId = url.searchParams.get('id') ?? url.pathname.split('/').filter(Boolean).pop();
  return externalId ? { site, externalId } : null;
}

export type AodRecord = {
  sources: string[];
  title: string;
  type: string;
  episodes: number;
  status: string;
  season: string | null;
  year: number | null;
  synonyms: string[];
  studios: string[];
  producers: string[];
  tags: string[];
  /** Link to the cover on the site it came from, when the record has a real one. */
  picture: string | null;
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);

/** A cover link we can show: https, and not one of the "no picture" stand-ins the dataset uses. */
export function usablePicture(v: unknown): string | null {
  if (typeof v !== 'string' || !/^https:\/\/[^\s]+$/.test(v) || v.length > 500) return null;
  return /no[_-]?pic|no[_-]?image|placeholder|githubusercontent/i.test(v) ? null : v;
}

/** Returns null for anything that is not a usable anime record (the first line of the file is metadata). */
export function parseAodLine(line: string): AodRecord | null {
  let v: unknown;
  try {
    v = JSON.parse(line);
  } catch {
    return null;
  }
  if (!isObject(v) || typeof v.title !== 'string' || v.title.trim() === '') return null;
  const sources = strings(v.sources);
  if (sources.length === 0) return null;
  const season = isObject(v.animeSeason) ? v.animeSeason : {};
  const year = typeof season.year === 'number' && Number.isInteger(season.year) && season.year > 1900 && season.year < 2100 ? season.year : null;
  return {
    sources,
    title: v.title.trim(),
    type: typeof v.type === 'string' ? v.type : 'UNKNOWN',
    episodes: typeof v.episodes === 'number' && Number.isInteger(v.episodes) && v.episodes > 0 ? v.episodes : 0,
    status: typeof v.status === 'string' ? v.status : 'UNKNOWN',
    season: typeof season.season === 'string' && season.season !== 'UNDEFINED' ? season.season : null,
    year,
    synonyms: strings(v.synonyms),
    studios: strings(v.studios),
    producers: strings(v.producers),
    tags: strings(v.tags),
    picture: usablePicture(v.picture),
  };
}

export const meta = (line: string): { lastUpdate: string } | null => {
  try {
    const v: unknown = JSON.parse(line);
    return isObject(v) && typeof v.lastUpdate === 'string' ? { lastUpdate: v.lastUpdate } : null;
  } catch {
    return null;
  }
};

/**
 * The dataset has no ids of its own, so a record is named after one of its
 * site ids. `known` maps ids seen in earlier runs to the key used then, so a
 * record keeps its key when it later gains a better-ranked id.
 */
export function aodToIncoming(r: AodRecord, known: ReadonlyMap<string, string>): Incoming | null {
  const seen = new Set<string>();
  const externalIds: ExternalIdRow[] = [];
  for (const url of r.sources) {
    const id = externalIdFromUrl(url);
    if (!id || seen.has(`${id.site}:${id.externalId}`)) continue;
    seen.add(`${id.site}:${id.externalId}`);
    externalIds.push(id);
  }
  if (externalIds.length === 0) return null;
  const ranked = [...externalIds].sort((a, b) => KEY_ORDER.indexOf(a.site) - KEY_ORDER.indexOf(b.site));
  const earlier = ranked.map((e) => known.get(`${e.site}:${e.externalId}`)).find((k) => k !== undefined);
  const first = ranked[0];
  if (!first) return null;
  const sourceKey = earlier ?? `${first.site}:${first.externalId}`;
  const synonyms = [...new Set(r.synonyms)].filter((s) => s !== r.title);
  return {
    title: {
      media: 'anime',
      primarySource: AOD,
      sourceKey,
      sourceUrl: null,
      format: r.type.toLowerCase(),
      titleMain: r.title,
      originalLanguage: null,
      status: r.status.toLowerCase(),
      year: r.year,
      season: r.season ? r.season.toLowerCase() : null,
      startDate: null,
      endDate: null,
      episodes: r.episodes > 0 ? r.episodes : null,
      chapters: null,
      volumes: null,
      contentRating: null,
      nsfw: r.tags.includes('hentai'),
      coverUrl: r.picture,
      synopsis: null,
      synopsisRights: null,
    },
    names: [{ position: 0, text: r.title, lang: null, kind: 'main' as const }, ...synonyms.map((text, i) => ({ position: i + 1, text, lang: null, kind: 'synonym' as const }))],
    externalIds,
    tags: [...new Set(r.tags)].map((tag) => ({ tag, isGenre: ANIME_GENRES.has(tag) })),
    credits: [
      ...[...new Set(r.studios)].map((name, position) => ({ role: 'studio' as const, position, name })),
      ...[...new Set(r.producers)].map((name, position) => ({ role: 'producer' as const, position, name })),
    ],
  };
}
