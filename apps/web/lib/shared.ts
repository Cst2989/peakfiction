import { findPerson, getList, getSharedEntry, getTitleDetail } from '@peakfiction/server';
import type { TitleDetail } from '@peakfiction/server';
import { cached, db } from './server';

// Lookups shared by a page's link preview text and its preview picture.
const personOf = (raw: string) => {
  let ref: string;
  try {
    ref = decodeURIComponent(raw);
  } catch {
    return Promise.resolve(null);
  }
  return cached(`who:${ref.startsWith('did:') ? ref : ref.toLowerCase()}`, 60, () => findPerson(db(), ref));
};
export const nameOf = (person: { displayName: string | null; handle: string | null }): string => person.displayName ?? person.handle ?? 'Someone';
const WORDS = ['', 'Appalling', 'Horrible', 'Very bad', 'Bad', 'Average', 'Fine', 'Good', 'Very good', 'Masterpiece', 'Peak fiction'];
export const scoreWord = (score: number): string => WORDS[score] ?? '';

export async function sharedList(owner: string, rkey: string) {
  const person = await personOf(owner);
  if (!person) return null;
  return cached(`list:${person.did}:${rkey}`, 20, () => getList(db(), person.did, rkey, { publicView: true }));
}

export async function sharedReview(owner: string, id: string) {
  if (!/^\d{1,15}$/.test(id)) return null;
  const person = await personOf(owner);
  if (!person) return null;
  return cached(`review:${person.did}:${id}`, 20, () => getSharedEntry(db(), person.did, Number(id)));
}

/** The number at the start of a title address such as "4242-chainsaw-man". Null when there is none. */
export function idOf(segment: string): number | null {
  const m = /^(\d{1,15})(?:-[a-z0-9-]{0,80})?$/.exec(segment);
  return m ? Number(m[1]) : null;
}

export async function sharedTitle(segment: string): Promise<TitleDetail | null> {
  const id = idOf(segment);
  if (id === null) return null;
  return cached(`title:${id}`, 600, () => getTitleDetail(db(), id));
}

const FORMAT_WORDS: Readonly<Record<string, string>> = { tv: 'TV', movie: 'Movie', ova: 'OVA', ona: 'ONA', special: 'Special', manga: 'Manga', manhwa: 'Manhwa', manhua: 'Manhua', novel: 'Novel', 'light novel': 'Light novel', one_shot: 'One-shot' };

/** The words of a title's link preview and its picture, in one place so they agree. */
export function titleCard(title: TitleDetail) {
  const kind = title.media === 'anime' ? 'Anime' : 'Manga';
  const format = FORMAT_WORDS[title.format.toLowerCase()];
  const kicker = [kind, format && format !== kind ? format : null, title.year].filter(Boolean).join(' · ');
  const length = title.total ? `${title.total} ${title.media === 'anime' ? 'episode' : 'chapter'}${title.total === 1 ? '' : 's'}` : null;
  // One number for the card: the source's own average across sites when it gives one, else the plain mean.
  const scores = title.ratings.filter((r) => r.site !== 'combined').map((r) => r.score);
  const rated = title.ratings.find((r) => r.site === 'combined')?.score ?? (scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null);
  const about = title.description?.replace(/\s+/g, ' ').trim() ?? '';
  const fallback = `${[kicker, length].filter(Boolean).join(' · ')}. Track it, score it and review it on Peak Fiction.`;
  return {
    name: title.englishTitle,
    heading: `${title.englishTitle} (${[kind, title.year].filter(Boolean).join(', ')})`,
    kicker,
    description: about ? (about.length > 200 ? `${about.slice(0, 197).replace(/\s+\S*$/, '')}…` : about) : fallback,
    body: about ? about.slice(0, 260) : undefined,
    score: rated ? { value: Math.round(rated * 10) / 10, word: 'rated elsewhere' } : undefined,
    length,
    genres: title.genres.slice(0, 3).map((g) => g.charAt(0).toUpperCase() + g.slice(1)),
    foot: [length, title.genres.slice(0, 3).map((g) => g.charAt(0).toUpperCase() + g.slice(1)).join(', ')].filter(Boolean).join(' · ') || kind,
  };
}
