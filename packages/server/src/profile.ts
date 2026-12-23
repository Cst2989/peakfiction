// A person's public name and picture. Peak Fiction has no profile of its own yet,
// so it shows the Bluesky one, read from Bluesky's public API without signing in.
import type { Db } from '@peakfiction/catalog';
import { getActor, upsertActor } from './entries';
import type { Profile } from './entries';

const PROFILE_API = 'https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile';
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() !== '' && v.length <= max ? v.trim() : null);

/** Reads the response of getProfile. Anything unexpected becomes null, never an error. */
export function parseProfile(body: unknown): Required<Profile> | null {
  if (!isObject(body)) return null;
  const avatar = text(body.avatar, 500);
  return {
    handle: text(body.handle, 253),
    displayName: text(body.displayName, 640),
    // Only a plain https link is ever shown as an image.
    avatarUrl: avatar && /^https:\/\/[^\s"'<>]+$/.test(avatar) ? avatar : null,
  };
}

/** Null when the person has no Bluesky profile, or the lookup fails or is slow. */
export async function fetchProfile(did: string, fetcher: typeof fetch = fetch): Promise<Required<Profile> | null> {
  try {
    const res = await fetcher(`${PROFILE_API}?actor=${encodeURIComponent(did)}`, { signal: AbortSignal.timeout(4000), headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    return parseProfile(await res.json());
  } catch {
    return null;
  }
}

const STALE_MS = 24 * 60 * 60 * 1000;

/** Looks the profile up again when we have never had it or it is a day old. Safe to call often. */
export async function refreshProfile(db: Db, did: string, opts: { force?: boolean } = {}): Promise<void> {
  const known = await getActor(db, did);
  const fresh = known && Date.now() - known.updatedAt.getTime() < STALE_MS && (known.avatarUrl !== null || known.displayName !== null);
  if (fresh && !opts.force) return;
  const profile = await fetchProfile(did);
  // A failed lookup still counts as a try, so a person without a profile is not asked about on every request.
  await upsertActor(db, did, profile ? { ...(profile.handle ? { handle: profile.handle } : {}), displayName: profile.displayName, avatarUrl: profile.avatarUrl } : {});
}
