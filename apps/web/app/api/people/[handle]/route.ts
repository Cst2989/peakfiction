import { findPerson, listLibrary, listListsOf } from '@peakfiction/server';
import { HttpError, cached, db, handle, json } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { person, items, lists }: someone's public library. Entries are public records in their own account; adult titles are left out here. */
export function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }): Promise<Response> {
  return handle(async () => {
    const ref = decodeURIComponent((await params).handle);
    const found = await cached(`person:${ref.toLowerCase()}`, 30, async () => {
      const person = await findPerson(db(), ref);
      return person ? { person, items: await listLibrary(db(), person.did, { publicView: true }), lists: await listListsOf(db(), person.did, { publicView: true }) } : null;
    });
    if (!found) throw new HttpError(404, 'Nobody here by that name');
    return json(found);
  });
}
