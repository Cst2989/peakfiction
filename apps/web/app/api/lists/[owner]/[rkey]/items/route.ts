import { updateList } from '@peakfiction/server';
import { HttpError, bodyOf, db, forget, handle, json, repoSession, requireViewer, track } from '../../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** POST { titleId, op: 'add' | 'remove' } → { list }: puts one title on the signed-in person's list, at the end, or takes it off. */
export function POST(request: Request, { params }: { params: Promise<{ rkey: string }> }): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    await track('list_add', '', 1, did);
    const { rkey } = await params;
    const body = await bodyOf(request);
    const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const { titleId, op } = fields;
    if (typeof titleId !== 'number' || !Number.isSafeInteger(titleId) || titleId < 1) throw new HttpError(400, 'titleId must be a title id');
    if (op !== 'add' && op !== 'remove') throw new HttpError(400, "op must be 'add' or 'remove'");
    const list = await updateList(db(), await repoSession(did), rkey, (current) => ({
      ...current,
      titleIds: op === 'add' ? [...current.titleIds.filter((id) => id !== titleId), titleId] : current.titleIds.filter((id) => id !== titleId),
    }));
    forget(`list:${did}:${rkey}`, 'person:', 'feed:lists');
    return json({ list });
  });
}
