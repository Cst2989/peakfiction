// Turning data into the short lines the screens show.
import type { Media, Status } from '../components/Status/status';
import type { Entry, TitleSummary } from './types';

const FORMATS: Record<string, string> = { tv: 'TV', ova: 'OVA', ona: 'ONA', movie: 'Movie', special: 'Special', manga: 'Manga', manhwa: 'Manhwa', manhua: 'Manhua', novel: 'Novel', oel: 'Comic' };
export const formatWord = (format: string, media: Media): string => FORMATS[format] ?? (media === 'anime' ? 'Anime' : 'Manga');
export const unitOf = (media: Media): 'episode' | 'chapter' => (media === 'anime' ? 'episode' : 'chapter');
const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "TV · 2023 · 28 episodes" */
export function titleMeta<T extends Pick<TitleSummary, 'format' | 'media' | 'year' | 'total'>>(t: T): string {
  const parts = [formatWord(t.format, t.media)];
  if (t.year) parts.push(String(t.year));
  if (t.total) parts.push(plural(t.total, unitOf(t.media)));
  return parts.join(' · ');
}

const STATES: Record<string, string> = { finished: 'Finished', completed: 'Finished', ongoing: 'Still running', releasing: 'Still running', upcoming: 'Not out yet', hiatus: 'On a break', cancelled: 'Cancelled' };
/** Where a title's release stands, in plain words. Null when the catalog does not say. */
export const releaseWord = (status: string): string | null => STATES[status] ?? null;

/** "TV · 2023 · Episode 12 of 28" for something under way, otherwise the plain meta. */
export function progressMeta(t: TitleSummary, e: Pick<Entry, 'progress' | 'status'>): string {
  if (e.status === 'completed' || e.progress === 0) return titleMeta(t);
  const unit = t.media === 'anime' ? 'Episode' : 'Chapter';
  // A title still coming out can be ahead of our count, so the count is shown as "137+" or left out.
  const where = !t.total || (!t.totalFinal && e.progress >= t.total) ? `${unit} ${e.progress}` : `${unit} ${e.progress} of ${t.total}${t.totalFinal ? '' : '+'}`;
  return [formatWord(t.format, t.media), t.year ? String(t.year) : null, where].filter(Boolean).join(' · ');
}

/** "38m", "5h", "2d", "3w", then a month and year. */
export function ago(isoTime: string, now: Date = new Date()): string {
  const then = new Date(isoTime);
  const minutes = Math.max(0, Math.floor((now.getTime() - then.getTime()) / 60_000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  const days = Math.floor(minutes / (60 * 24));
  if (days < 7) return `${days}d`;
  if (days < 35) return `${Math.floor(days / 7)}w`;
  return then.toLocaleDateString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** The date column of the library: what happened last, and when. */
export function entryDate(e: Entry, now: Date = new Date()): string {
  if (e.status === 'completed' && e.finishedAt) {
    const when = ago(e.finishedAt, now);
    return when === 'now' ? 'Finished just now' : /^\d/.test(when) ? `Finished ${when} ago` : `Finished ${when}`;
  }
  const word = ago(e.updatedAt, now);
  return word === 'now' ? 'Updated just now' : /^\d/.test(word) ? `Updated ${word} ago` : `Updated ${word}`;
}

const VERBS: Record<Status, Record<Media, string>> = {
  inProgress: { anime: 'is watching', manga: 'is reading' },
  planned: { anime: 'plans to watch', manga: 'plans to read' },
  completed: { anime: 'finished', manga: 'finished' },
  onHold: { anime: 'put on hold', manga: 'put on hold' },
  dropped: { anime: 'dropped', manga: 'dropped' },
};
/**
 * What someone did, written to follow their name. Says the one thing their last save changed:
 * "read chapter 77", "rated", "reviewed". Falls back to where they are with the title.
 */
export function activityVerb(e: Pick<Entry, 'status' | 'progress' | 'change' | 'changeFrom'>, media: Media): string {
  if (e.change === 'review') return 'reviewed';
  if (e.change === 'score') return 'rated';
  if (e.change === 'progress' && e.status !== 'completed' && e.progress > 0) {
    const did = media === 'anime' ? 'watched' : 'read';
    const unit = media === 'anime' ? 'episode' : 'chapter';
    const from = e.changeFrom ?? 0;
    if (e.progress === from + 1) return `${did} ${unit} ${e.progress}`;
    // Several at once: name the stretch. Going back is a correction, so it just says where they are.
    return e.progress > from ? `${did} ${unit}s ${from + 1} to ${e.progress}` : `is at ${unit} ${e.progress}`;
  }
  return VERBS[e.status][media];
}

export const titleHref = (id: number): string => `/title/${id}`;
const personRef = (person: { did: string; handle: string | null }): string => encodeURIComponent(person.handle ?? person.did);
export const listHref = (owner: { did: string; handle: string | null }, rkey: string): string => `/list/${personRef(owner)}/${rkey}`;
export const reviewHref = (person: { did: string; handle: string | null }, titleId: number): string => `/review/${personRef(person)}/${titleId}`;
/** A person's page: by handle when they have one, else by their account id. */
export const profileHref = (person: { did: string; handle: string | null }): string => `/profile/${encodeURIComponent(person.handle ?? person.did)}`;

/** How far through the year we are, as a share of the goal: the pace needed to finish on time. */
export function paceNote(tally: { goal: number | null; done: number }, year: number, now: Date): string {
  if (tally.goal === null) return '';
  if (tally.done >= tally.goal) return 'Goal reached';
  if (now.getUTCFullYear() !== year) return `${tally.goal - tally.done} short`;
  const start = Date.UTC(year, 0, 1);
  const expected = Math.floor(tally.goal * ((now.getTime() - start) / (Date.UTC(year + 1, 0, 1) - start)));
  const gap = tally.done - expected;
  return gap >= 0 ? (gap === 0 ? 'On pace' : `${gap} ahead of pace`) : `${-gap} behind pace`;
}

/** The page of titles with a tag. Lower case, so one tag has one address however the catalog writes it. */
export const tagHref = (tag: string): string => `/discover/tag/${encodeURIComponent(tag.toLowerCase())}`;
/** The page of titles by a person or studio. */
export const creatorHref = (name: string): string => `/discover/creator/${encodeURIComponent(name)}`;
