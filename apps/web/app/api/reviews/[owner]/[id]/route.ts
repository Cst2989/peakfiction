import { findPerson, getSharedEntry } from '@peakfiction/server';
import { HttpError, cached, db, handle, idParam, json, refOf, requireReader } from '../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { person, title, entry }: one person's score and review of one title. Only for someone signed in. */
export function GET(request: Request, { params }: { params: Promise<{ owner: string; id: string }> }): Promise<Response> {
  return handle(async () => {
    await requireReader(request);
    const { owner, id } = await params;
    const { ref, key } = refOf(owner);
    const titleId = idParam(id);
    const found = await cached(`review:${key}:${titleId}`, 20, async () => {
      const person = await findPerson(db(), ref);
      return person ? getSharedEntry(db(), person.did, titleId) : null;
    });
    if (!found) throw new HttpError(404, 'No such review');
    return json(found);
  });
}
