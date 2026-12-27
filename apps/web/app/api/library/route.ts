import { isStatus, libraryFacts, libraryPage, listLibrary } from '@peakfiction/server';
import { HttpError, db, handle, json, viewerDid } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET ?page=1&status=&offset=&limit= → { items, next, facts }: one page of the signed-in person's library, with the counts shown above it.
 * Without `page` → { items }: the whole library, for the few places that sort and search all of it.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await viewerDid(request);
    if (!did) throw new HttpError(401, 'Sign in first');
    const q = new URL(request.url).searchParams;
    const media = q.get('media');
    if (!q.has('page')) return json({ items: await listLibrary(db(), did, { media: media === 'anime' || media === 'manga' ? media : undefined, known: q.has('known') }) });
    const status = q.get('status');
    if (status !== null && !isStatus(status)) throw new HttpError(400, 'Unknown status');
    const [page, facts] = await Promise.all([
      libraryPage(db(), did, { status: status ?? undefined, offset: Number(q.get('offset')) || 0, limit: Number(q.get('limit')) || undefined }),
      libraryFacts(db(), did),
    ]);
    return json({ ...page, facts });
  });
}
