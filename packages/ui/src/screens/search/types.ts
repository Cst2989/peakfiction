// What the search API returns. The client checks it before use: a response is
// data from the network, not something to trust.
export type SearchEntry = {
  id: number;
  media: 'anime' | 'manga';
  format: string;
  title: string;
  year: number | null;
  episodes: number | null;
  chapters: number | null;
  volumes: number | null;
  status: string;
  cover: string | null;
};
export type SearchGroup = { key: string; title: string; nativeTitle: { text: string; lang: string } | null; entries: SearchEntry[] };
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const numOrNull = (v: unknown): v is number | null => v === null || (typeof v === 'number' && Number.isFinite(v));

function parseEntry(v: unknown): SearchEntry | null {
  if (!isObject(v)) return null;
  const { id, media, format, title, year, episodes, chapters, volumes, status } = v;
  // Only an https link is ever used as an image.
  const cover = typeof v.cover === 'string' && v.cover.startsWith('https://') ? v.cover : null;
  if (typeof id !== 'number' || !Number.isInteger(id)) return null;
  if (media !== 'anime' && media !== 'manga') return null;
  if (typeof format !== 'string' || typeof title !== 'string' || title === '' || typeof status !== 'string') return null;
  if (!numOrNull(year) || !numOrNull(episodes) || !numOrNull(chapters) || !numOrNull(volumes)) return null;
  return { id, media, format, title, year, episodes, chapters, volumes, status, cover };
}

/** Throws when the response is not the expected shape. Entries that are malformed are dropped. */
export function parseSearchResponse(body: unknown): SearchGroup[] {
  if (!isObject(body) || !Array.isArray(body.groups)) throw new Error('Unexpected search response');
  const out: SearchGroup[] = [];
  for (const g of body.groups) {
    if (!isObject(g) || typeof g.key !== 'string' || typeof g.title !== 'string' || !Array.isArray(g.entries)) continue;
    const entries = g.entries.map(parseEntry).filter((e): e is SearchEntry => e !== null);
    if (entries.length === 0) continue;
    const n = g.nativeTitle;
    const nativeTitle = isObject(n) && typeof n.text === 'string' && typeof n.lang === 'string' ? { text: n.text, lang: n.lang } : null;
    out.push({ key: g.key, title: g.title, nativeTitle, entries });
  }
  return out;
}

const FORMATS: Record<string, string> = { tv: 'TV', ova: 'OVA', ona: 'ONA', movie: 'Movie', special: 'Special', manga: 'Manga', manhwa: 'Manhwa', manhua: 'Manhua', novel: 'Novel', oel: 'Comic' };
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "TV · 2022 · 12 episodes", "2018 · 232 chapters", "Novel · 2021". */
export function entryMeta(e: SearchEntry): string {
  // "Manga" is already said by the line above it, so only other formats are named.
  const parts = e.format === 'manga' ? [] : [FORMATS[e.format] ?? (e.media === 'anime' ? 'Anime' : 'Other')];
  if (e.year) parts.push(String(e.year));
  if (e.media === 'anime' && e.episodes) parts.push(count(e.episodes, 'episode'));
  if (e.media === 'manga' && e.chapters) parts.push(count(e.chapters, 'chapter'));
  else if (e.media === 'manga' && e.volumes) parts.push(count(e.volumes, 'volume'));
  return parts.join(' · ');
}
