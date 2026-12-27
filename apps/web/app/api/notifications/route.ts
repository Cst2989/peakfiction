import { listNotices, markRead, unreadCount } from '@peakfiction/server';
import { HttpError, bodyOf, db, handle, json, requireViewer, viewerDid } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET → { items, unread, next }: the signed-in person's notifications, newest first. `?before=` is the last answer's `next`.
 * GET ?count=1 → { unread }: only the number, for the bell.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await viewerDid(request);
    const q = new URL(request.url).searchParams;
    if (!did) return json(q.has('count') ? { unread: 0 } : { items: [], unread: 0, next: null });
    if (q.has('count')) return json({ unread: await unreadCount(db(), did) });
    return json(await listNotices(db(), did, { before: Number(q.get('before')) || undefined }));
  });
}

/** POST { ids?: number[] } → { ok }: marks those read, or all of them when none are named. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const body = await bodyOf(request);
    const raw = typeof body === 'object' && body !== null && 'ids' in body ? (body as { ids: unknown }).ids : undefined;
    if (raw !== undefined && !Array.isArray(raw)) throw new HttpError(400, 'ids must be a list');
    const ids = Array.isArray(raw) ? raw.filter((v): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0) : undefined;
    await markRead(db(), did, ids);
    return json({ ok: true });
  });
}
