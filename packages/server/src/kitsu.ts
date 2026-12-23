// Reads one person's public Kitsu library, at their own request, through Kitsu's
// public API. No sign-in, so entries marked private are never returned.
import { InputError } from './library';
import type { ListItem } from './import';
import type { Media, Status } from './lexicon';

const API = 'https://kitsu.io/api/edge';
const PAGE = 500;
const STATUS: Record<string, Status> = { current: 'inProgress', planned: 'planned', completed: 'completed', on_hold: 'onHold', dropped: 'dropped' };
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** A Kitsu profile name: what follows kitsu.app/users/ in the address of the profile. */
export function cleanKitsuName(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.trim().replace(/^@/, '').replace(/^https?:\/\/kitsu\.(?:io|app)\/users\//, '').replace(/\/.*$/, '') : '';
  if (!/^[A-Za-z0-9_\-. ]{2,40}$/.test(name)) throw new InputError('Enter your Kitsu username, or paste the link to your Kitsu profile.');
  return name;
}

const dateOf = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const date = new Date(v);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** Reads one page of library entries. Malformed and private entries are skipped. */
export function parseKitsuPage(body: unknown, media: Media): { items: ListItem[]; more: boolean } {
  if (!isObject(body) || !Array.isArray(body.data)) return { items: [], more: false };
  const titles = new Map<string, string>();
  for (const inc of Array.isArray(body.included) ? body.included : []) {
    if (isObject(inc) && inc.type === media && typeof inc.id === 'string' && isObject(inc.attributes) && typeof inc.attributes.canonicalTitle === 'string') titles.set(inc.id, inc.attributes.canonicalTitle);
  }
  const items: ListItem[] = [];
  for (const row of body.data) {
    if (!isObject(row) || !isObject(row.attributes) || !isObject(row.relationships)) continue;
    const a = row.attributes;
    const rel = row.relationships[media];
    const ref = isObject(rel) && isObject(rel.data) ? rel.data : null;
    const status = typeof a.status === 'string' ? STATUS[a.status] : undefined;
    if (!ref || typeof ref.id !== 'string' || !/^\d{1,12}$/.test(ref.id) || !status || a.private === true) continue;
    // Kitsu scores run from 2 to 20, in half points of a 10 scale.
    const score = typeof a.ratingTwenty === 'number' ? Math.round(a.ratingTwenty / 2) : 0;
    items.push({
      media,
      ids: [{ site: 'kitsu', externalId: ref.id }],
      title: titles.get(ref.id) ?? `Kitsu ${media} ${ref.id}`,
      status,
      progress: typeof a.progress === 'number' && Number.isInteger(a.progress) && a.progress > 0 ? Math.min(a.progress, 100_000) : 0,
      score: score >= 1 && score <= 10 ? score : null,
      // Kitsu notes are personal notes, not reviews, so they are not brought over into a public review.
      review: null,
      startedAt: dateOf(a.startedAt),
      finishedAt: dateOf(a.finishedAt),
    });
  }
  return { items, more: isObject(body.links) && typeof body.links.next === 'string' };
}

async function get(path: string, fetcher: typeof fetch): Promise<unknown> {
  let res: Response;
  try {
    res = await fetcher(`${API}${path}`, { headers: { accept: 'application/vnd.api+json' }, signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new InputError('Kitsu did not answer. Try again in a minute.');
  }
  if (res.status === 429) throw new InputError('Kitsu is busy right now. Try again in a minute.');
  if (!res.ok) throw new InputError('Kitsu could not give us that list. Try again in a minute.');
  return res.json().catch(() => null);
}

/** Finds the account by its profile name, then by its display name when exactly one person has it. */
async function userIdOf(name: string, fetcher: typeof fetch): Promise<string> {
  for (const filter of ['slug', 'name']) {
    const body = await get(`/users?filter%5B${filter}%5D=${encodeURIComponent(name)}&fields%5Busers%5D=slug&page%5Blimit%5D=2`, fetcher);
    const found = isObject(body) && Array.isArray(body.data) ? body.data.filter((u): u is { id: string } => isObject(u) && typeof u.id === 'string' && /^\d+$/.test(u.id)) : [];
    if (found.length === 1 && found[0]) return found[0].id;
    if (found.length > 1) throw new InputError(`More than one Kitsu account is called ${name}. Paste the link to your Kitsu profile instead.`);
  }
  throw new InputError(`Kitsu has no user called ${name}.`);
}

/** A person's whole public library, anime then manga. Throws InputError with a message fit to show. */
export async function fetchKitsuList(rawName: unknown, fetcher: typeof fetch = fetch): Promise<ListItem[]> {
  const userId = await userIdOf(cleanKitsuName(rawName), fetcher);
  const all: ListItem[] = [];
  for (const media of ['anime', 'manga'] as const) {
    for (let page = 0; page < 12; page++) {
      const query = `filter%5BuserId%5D=${userId}&filter%5Bkind%5D=${media}&include=${media}&fields%5B${media}%5D=canonicalTitle` +
        `&fields%5BlibraryEntries%5D=status,progress,ratingTwenty,startedAt,finishedAt,private,${media}&page%5Blimit%5D=${PAGE}&page%5Boffset%5D=${page * PAGE}`;
      const result = parseKitsuPage(await get(`/library-entries?${query}`, fetcher), media);
      all.push(...result.items);
      if (!result.more) break;
    }
  }
  return all;
}
