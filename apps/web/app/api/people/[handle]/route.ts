import { findPerson, isStatus, libraryFacts, libraryPage, listListsOf } from '@peakfiction/server';
import { HttpError, cached, db, handle, json, refOf, requireReader } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET ?status=&offset= → { person, lists, facts, items, next }: one page of someone's public library.
 * Only for someone signed in. Adult titles are left out here.
 */
export function GET(request: Request, { params }: { params: Promise<{ handle: string }> }): Promise<Response> {
  return handle(async () => {
    await requireReader(request);
    const { ref, key } = refOf((await params).handle);
    const q = new URL(request.url).searchParams;
    const status = q.get('status');
    if (status !== null && !isStatus(status)) throw new HttpError(400, 'Unknown status');
    const offset = Math.min(Math.max(Math.trunc(Number(q.get('offset')) || 0), 0), 5000);
    const about = await cached(`person:${key}`, 30, async () => {
      const person = await findPerson(db(), ref);
      if (!person) return null;
      const [lists, facts] = await Promise.all([listListsOf(db(), person.did, { publicView: true }), libraryFacts(db(), person.did, { publicView: true })]);
      return { person, lists, facts };
    });
    if (!about) throw new HttpError(404, 'Nobody here by that name');
    const page = await cached(`person:${key}:${status ?? 'all'}:${offset}`, 30, () => libraryPage(db(), about.person.did, { status: status ?? undefined, offset, publicView: true }));
    return json({ ...about, ...page });
  });
}
