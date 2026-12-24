import { deleteList, findPerson, getList, parseListInput, updateList } from '@peakfiction/server';
import { HttpError, bodyOf, cached, db, forget, handle, json, repoSession, requireViewer, viewerDid } from '../../../../../lib/server';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ owner: string; rkey: string }> };

/** GET → { list, mine }: a list anyone can open. Adult titles are left out for everyone but its owner. */
export function GET(request: Request, { params }: Ctx): Promise<Response> {
  return handle(async () => {
    const { owner, rkey } = await params;
    const ref = decodeURIComponent(owner);
    const person = await cached(`who:${ref.toLowerCase()}`, 60, () => findPerson(db(), ref));
    if (!person) throw new HttpError(404, 'No such list');
    const mine = (await viewerDid(request)) === person.did;
    const list = mine ? await getList(db(), person.did, rkey) : await cached(`list:${person.did}:${rkey}`, 20, () => getList(db(), person.did, rkey, { publicView: true }));
    if (!list) throw new HttpError(404, 'No such list');
    return json({ list, mine });
  });
}

/** PUT { name?, description?, hidden?, titleIds? } → { list }. Only its owner. Fields left out stay as they are. */
export function PUT(request: Request, { params }: Ctx): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const { rkey } = await params;
    const body = await bodyOf(request);
    const list = await updateList(db(), await repoSession(did), rkey, (current) => parseListInput(body, current));
    forget(`list:${did}:${rkey}`, 'person:', 'feed:lists');
    return json({ list });
  });
}

/** DELETE → removes the list from the person's repository and the index. The titles stay in their library. */
export function DELETE(request: Request, { params }: Ctx): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const { rkey } = await params;
    await deleteList(db(), await repoSession(did), rkey);
    forget(`list:${did}:${rkey}`, 'person:', 'feed:lists');
    return json({ ok: true });
  });
}
