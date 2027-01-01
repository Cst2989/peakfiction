import { ConnectError, approveAgent, findPerson, isAdmin, isKnownReturn, loadConfig, parseAuthorize, refuseAgent } from '@peakfiction/server';
import { HttpError, bodyOf, db, handle, json, limit, requireViewer, track, viewerDid } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

const check = async (query: string) => {
  try {
    return await parseAuthorize(db(), new URLSearchParams(query.slice(0, 4000)));
  } catch (error) {
    if (error instanceof ConnectError) throw new HttpError(400, error.message);
    throw error;
  }
};

/**
 * GET ?<what the assistant sent> → what the approval page shows: which assistant is asking, where it will be
 * sent back to, what it wants, and who is signed in. Nothing is granted by reading this.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    await limit(request, 'connect-request', 30);
    const req = await check(new URL(request.url).search.slice(1));
    const did = await viewerDid(request);
    const person = did ? await findPerson(db(), did) : null;
    return json({ assistant: req.client.name, returnsTo: new URL(req.redirectUri).host, known: isKnownReturn(req.redirectUri), scope: req.scope, viewer: did ? { handle: person?.handle ?? null, admin: isAdmin(loadConfig(), did) } : null });
  });
}

/**
 * POST { query, allow } → { redirect }: the signed-in person's answer. Only counts when it comes from our own
 * page (requireViewer checks that), so no other site can approve on someone's behalf.
 */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    await limit(request, 'connect-approve', 20);
    const body = await bodyOf(request);
    const query = typeof body === 'object' && body !== null && 'query' in body && typeof body.query === 'string' ? body.query : '';
    const allow = typeof body === 'object' && body !== null && 'allow' in body && body.allow === true;
    const req = await check(query);
    if (!allow) return json({ redirect: refuseAgent(req) });
    await track('agent_connect', req.scope.includes('write') ? 'read and write' : 'read only', 1, did);
    return json({ redirect: await approveAgent(db(), did, req) });
  });
}
