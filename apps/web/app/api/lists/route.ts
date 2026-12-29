import { createList, listListsOf, listsHolding, parseListInput } from '@peakfiction/server';
import { HttpError, bodyOf, db, forget, handle, json, repoSession, requireViewer, viewerDid, track } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET [?title=ID] → { lists, holding }: the signed-in person's lists, and which of them hold that title. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await viewerDid(request);
    if (!did) throw new HttpError(401, 'Sign in first');
    const raw = new URL(request.url).searchParams.get('title') ?? '';
    const titleId = /^\d{1,15}$/.test(raw) ? Number(raw) : null;
    const lists = await listListsOf(db(), did);
    return json({ lists, holding: titleId ? await listsHolding(db(), did, titleId) : [] });
  });
}

/** POST { name, description?, titleIds? } → { list }. Written to the person's repository, then indexed. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const input = parseListInput(await bodyOf(request));
    await track('list_create', '', 1, did);
    const list = await createList(db(), await repoSession(did), input);
    forget(`person:`, 'feed:lists');
    return json({ list });
  });
}
