import { getActor, isAdmin, loadConfig, refreshProfile, touchMember } from '@peakfiction/server';
import { cached, db, handle, json, viewerDid } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/** Who is signed in, or { viewer: null }. `admin` is true only for the accounts that run the site. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await viewerDid(request);
    if (!did) return json({ viewer: null });
    // Opening the app counts as being here today. Written once a day per person; this copy of the server remembers it has.
    await cached(`here:${did}:${new Date().toISOString().slice(0, 10)}`, 86_400, async () => { await touchMember(db(), did); return true; });
    // A name and picture change rarely, so they are remembered for a minute instead of read on every page.
    const viewer = await cached(`viewer:${did}`, 60, async () => {
      await refreshProfile(db(), did).catch(() => {});
      const actor = await getActor(db(), did);
      return { did, handle: actor?.handle ?? null, displayName: actor?.displayName ?? null, avatarUrl: actor?.avatarUrl ?? null };
    });
    return json({ viewer, admin: isAdmin(loadConfig(), did) });
  });
}
