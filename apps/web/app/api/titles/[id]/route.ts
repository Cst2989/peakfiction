import { getEntryRow, getTitleDetail, viewOf } from '@peakfiction/server';
import { HttpError, cached, db, handle, idParam, json, viewerDid } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { title, entry }: the title page, with the viewer's own entry when signed in. */
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const id = idParam((await params).id);
    // Catalog facts change only when the catalog is refreshed.
    const title = await cached(`title:${id}`, 600, () => getTitleDetail(db(), id));
    if (!title) throw new HttpError(404, 'No such title');
    const did = await viewerDid(request);
    const row = did ? await getEntryRow(db(), did, id) : null;
    return json({ title, entry: row ? viewOf(row) : null });
  });
}
