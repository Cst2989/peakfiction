import { usageDetail } from '@peakfiction/server';
import { HttpError, bodyOf, handle, json, limit, requireViewer, track } from '../../../lib/server';

export const dynamic = 'force-dynamic';

// What the app itself may report: things that happen in the browser and never reach the server otherwise.
const SHARED = ['bluesky', 'x', 'copy'];
const KINDS = ['title', 'list', 'review', 'profile', 'grid', 'challenge', 'page'];

/** POST { event: "share", where, what } → { ok }: counts one share, by where it went and what kind of page it was. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    await limit(request, 'usage', 30, { local: true });
    const body = await bodyOf(request);
    const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const where = usageDetail(fields.where);
    const what = usageDetail(fields.what);
    if (fields.event !== 'share' || !SHARED.includes(where) || !KINDS.includes(what)) throw new HttpError(400, 'Unknown event');
    await track('share', `${where}, ${what}`, 1, did);
    return json({ ok: true });
  });
}
