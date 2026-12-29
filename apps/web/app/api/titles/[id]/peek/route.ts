import { getTitleDetail } from '@peakfiction/server';
import { HttpError, cached, db, handle, idParam, publicJson } from '../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → the few facts the hover card shows: names, kind, year, length, release state, genres, score and description. The same for everyone, so it is kept at the edge. */
export function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const id = idParam((await params).id);
    const title = await cached(`title:${id}`, 3600, () => getTitleDetail(db(), id));
    if (!title) throw new HttpError(404, 'No such title');
    // The English name only when it says something the main title does not.
    const english = title.englishTitle.trim().toLowerCase() === title.title.trim().toLowerCase() ? null : title.englishTitle;
    const score = title.ratings.find((r) => r.site === 'combined')?.score ?? title.ratings[0]?.score ?? null;
    const body = { title: title.title, english, description: title.description, media: title.media, format: title.format, year: title.year, total: title.total, status: title.status, genres: title.genres.slice(0, 4), score };
    // A title's facts change rarely: the network keeps a copy for a day and the browser for an hour.
    return publicJson(body, 86_400, { browserSeconds: 3600 });
  });
}
