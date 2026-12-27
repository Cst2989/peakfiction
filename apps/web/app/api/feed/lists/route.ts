import { followedHere, recentLists } from '@peakfiction/server';
import { cached, db, handle, json, requireReader } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET [?mine=1|following] → { lists }: public lists made or changed lately, newest first, for the feed. Only for someone signed in.
 * With a sign-in and `mine`, each says whether the reader follows its owner; `mine=following` keeps only those.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const reader = await requireReader(request);
    const mine = new URL(request.url).searchParams.get('mine');
    const did = mine ? reader : null;
    if (!did) return json({ lists: await cached('feed:lists', 30, () => recentLists(db())) });
    const following = await cached(`following:${did}`, 60, () => followedHere(db(), did));
    return json({ lists: await recentLists(db(), { following, only: mine === 'following' }) });
  });
}
