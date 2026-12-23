// Turns rows of the MangaBaka SQLite dump into catalog records. Pure functions: no I/O.
import type { CreditRow, ExternalIdRow, Incoming, NameRow } from './write';

export const MANGABAKA = 'mangabaka';

export type SeriesRow = {
  id: number;
  canonical_url: string;
  authors: string | null;
  artists: string | null;
  description: string | null;
  published_start_date: string | null;
  published_end_date: string | null;
  status: string;
  content_rating: string;
  type: string;
  original_language: string | null;
  final_volume: number | null;
  total_chapters: number | null;
  cover_url_template: string | null;
};
export type SeriesTitleRow = { series_id: number; position: number; language: string; traits: string; title: string; is_primary: number };
export type SeriesSourceRow = { series_id: number; provider: string; id: string | null };
export type SeriesTagRow = { series_id: number; name: string; is_genre: number };

const PROVIDERS: Record<string, string> = {
  my_anime_list: 'myanimelist',
  anilist: 'anilist',
  anime_planet: 'anime-planet',
  kitsu: 'kitsu',
  manga_updates: 'mangaupdates',
  shikimori: 'shikimori',
  anime_news_network: 'ann',
};

function jsonStrings(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [];
  } catch {
    return [];
  }
}
const wholeNumber = (v: number | null): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 1 && v < 100000 ? Math.floor(v) : null);
const isoDate = (v: string | null): string | null => (v && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(v) ? v : null);

/**
 * Which title leads. English first, because the app's interface is English for
 * now: the official English title, then the primary English one, then the
 * romanised original, then whatever the source ranks first.
 */
export function pickMain(titles: readonly SeriesTitleRow[]): SeriesTitleRow | undefined {
  const has = (t: SeriesTitleRow, trait: string) => jsonStrings(t.traits).includes(trait);
  const en = titles.filter((t) => t.language === 'en');
  return (
    en.find((t) => has(t, 'official') && t.is_primary === 1) ??
    en.find((t) => t.is_primary === 1) ??
    en.find((t) => has(t, 'official')) ??
    en[0] ??
    titles.find((t) => t.language.endsWith('-Latn') && t.is_primary === 1) ??
    titles.find((t) => t.is_primary === 1) ??
    titles[0]
  );
}

export function seriesToIncoming(s: SeriesRow, titles: readonly SeriesTitleRow[], sources: readonly SeriesSourceRow[], tags: readonly SeriesTagRow[]): Incoming | null {
  const usable = titles.filter((t) => t.title.trim() !== '').sort((a, b) => a.position - b.position);
  const main = pickMain(usable);
  if (!main) return null;
  const names: NameRow[] = usable.map((t, position) => {
    const traits = jsonStrings(t.traits);
    const kind = t === main ? 'main' : traits.includes('native') && !t.language.endsWith('-Latn') ? 'native' : traits.includes('official') ? 'official' : 'synonym';
    return { position, text: t.title.trim(), lang: t.language || null, kind } as const;
  });
  const externalIds: ExternalIdRow[] = [{ site: MANGABAKA, externalId: String(s.id) }];
  for (const src of sources) {
    const site = PROVIDERS[src.provider];
    if (site && src.id) externalIds.push({ site, externalId: src.id });
  }
  const start = isoDate(s.published_start_date);
  const credits: CreditRow[] = [
    ...[...new Set(jsonStrings(s.authors))].map((name, position) => ({ role: 'author' as const, position, name })),
    ...[...new Set(jsonStrings(s.artists))].map((name, position) => ({ role: 'artist' as const, position, name })),
  ];
  const synopsis = s.description?.trim() || null;
  return {
    title: {
      media: 'manga',
      primarySource: MANGABAKA,
      sourceKey: String(s.id),
      sourceUrl: s.canonical_url,
      format: s.type,
      titleMain: main.title.trim(),
      originalLanguage: s.original_language,
      status: s.status,
      year: start ? Number(start.slice(0, 4)) : null,
      season: null,
      startDate: start,
      endDate: isoDate(s.published_end_date),
      episodes: null,
      chapters: wholeNumber(s.total_chapters),
      volumes: wholeNumber(s.final_volume),
      contentRating: s.content_rating,
      nsfw: s.content_rating === 'erotica' || s.content_rating === 'pornographic',
      coverUrl: s.cover_url_template && s.cover_url_template.startsWith('https://') ? s.cover_url_template : null,
      synopsis,
      // Descriptions in the dump mostly come from other sites and publishers, and stay under their terms.
      synopsisRights: synopsis ? 'third-party' : null,
    },
    names,
    externalIds,
    tags: [...new Map(tags.map((t) => [t.name, { tag: t.name, isGenre: t.is_genre === 1 }])).values()],
    credits,
  };
}
