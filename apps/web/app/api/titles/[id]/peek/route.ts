import { getTitleDetail } from '@peakfiction/server';
import { HttpError, cached, db, handle, idParam, publicJson } from '../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { title, english, description }: the few facts the hover card shows. The same for everyone, so it is kept at the edge. */
export function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const id = idParam((await params).id);
    const title = await cached(`title:${id}`, 600, () => getTitleDetail(db(), id));
    if (!title) throw new HttpError(404, 'No such title');
    // The English name only when it says something the main title does not.
    const english = title.englishTitle.trim().toLowerCase() === title.title.trim().toLowerCase() ? null : title.englishTitle;
    return publicJson({ title: title.title, english, description: title.description }, 86_400);
  });
}
