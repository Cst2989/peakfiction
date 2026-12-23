import { findPerson, getSharedEntry } from '@peakfiction/server';
import { HttpError, cached, db, handle, idParam, json } from '../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { person, title, entry }: one person's score and review of one title. Public, like the record it comes from. */
export function GET(_request: Request, { params }: { params: Promise<{ owner: string; id: string }> }): Promise<Response> {
  return handle(async () => {
    const { owner, id } = await params;
    const ref = decodeURIComponent(owner);
    const titleId = idParam(id);
    const found = await cached(`review:${ref.toLowerCase()}:${titleId}`, 20, async () => {
      const person = await findPerson(db(), ref);
      return person ? getSharedEntry(db(), person.did, titleId) : null;
    });
    if (!found) throw new HttpError(404, 'No such review');
    return json(found);
  });
}
