import { everyoneStream, followedHere, followsAreStale, listFeed, syncFollows } from '@peakfiction/server';
import { cached, db, forget, handle, json, repoSession, requireReader, wantsFresh, track } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET ?media=anime|manga&before=… → { items, next }: one page of activity, by rank.
 *
 * Only for someone signed in. Without `mine` it is the same for every reader. With `mine=1`, people the reader follows on Bluesky are moved up; with `mine=following`, only
 * they show. Those answers are private and never cached between people. `fresh` (sent by
 * someone who just changed their library) skips the server's own copy.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const reader = await requireReader(request);
    const params = new URL(request.url).searchParams;
    const raw = params.get('media');
    const media: 'anime' | 'manga' | undefined = raw === 'anime' || raw === 'manga' ? raw : undefined;
    const before = (params.get('before') ?? '').slice(0, 500) || null;
    const query = { limit: 20, media, before };
    const fresh = await wantsFresh(request);
    const shared = () => cached(`feed:${media ?? 'all'}:${before ?? ''}`, 20, () => everyoneStream(db(), query), { skipRead: fresh });
    const mine = params.get('mine');
    // The top of the feed, by which choice it was opened with.
    if (!before) await track('feed', `${mine === 'following' ? 'following' : 'everyone'}, ${media ?? 'anime and manga'}`, 1, reader);
    const did = mine ? reader : null;
    if (!did) {
      const page = await listFeed(db(), { ...query, everyone: await shared() });
      return json(page);
    }
    // At the top of the feed, bring a stale copy of their follows up to date first. Not worth failing the feed over.
    if (!before && await cached(`follows-stale:${did}`, 300, () => followsAreStale(db(), did))) {
      await repoSession(did).then((session) => syncFollows(db(), session)).catch(() => {});
      forget(`follows-stale:${did}`, `following:${did}`);
    }
    const following = await cached(`following:${did}`, 60, () => followedHere(db(), did));
    const only = mine === 'following';
    return json(await listFeed(db(), { ...query, following, only, everyone: only ? undefined : await shared() }));
  });
}
