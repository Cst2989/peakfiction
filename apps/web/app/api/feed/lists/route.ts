import { followedHere, recentLists } from '@peakfiction/server';
import { cached, db, handle, json, publicJson, viewerDid } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET [?mine=1|following] → { lists }: public lists made or changed lately, newest first, for the feed.
 * With a sign-in and `mine`, each says whether the reader follows its owner; `mine=following` keeps only those.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const mine = new URL(request.url).searchParams.get('mine');
    const did = mine ? await viewerDid(request) : null;
    if (!did) return publicJson({ lists: await cached('feed:lists', 30, () => recentLists(db())) }, 30);
    const following = await cached(`following:${did}`, 60, () => followedHere(db(), did));
    return json({ lists: await recentLists(db(), { following, only: mine === 'following' }) });
  });
}
