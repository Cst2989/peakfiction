import { getList, loadTagCounts, suggestForList } from '@peakfiction/server';
import { HttpError, cached, db, handle, json, requireViewer, track } from '../../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { picks }: titles that would sit well on one of the signed-in person's own lists, given what is on it. */
export function GET(request: Request, { params }: { params: Promise<{ rkey: string }> }): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    await track('list_suggest', '', 1, did);
    const { rkey } = await params;
    const list = await getList(db(), did, rkey);
    if (!list) throw new HttpError(404, 'No such list');
    const counts = await cached('tagcounts', 3600, () => loadTagCounts(db()));
    return json({ picks: await suggestForList(db(), did, list.items.map((i) => i.id), counts) });
  });
}
