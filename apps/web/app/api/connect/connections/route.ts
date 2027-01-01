import { endAgentConnection, listAgentConnections } from '@peakfiction/server';
import { HttpError, db, handle, json, requireViewer } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { connections }: the assistants the signed-in person has approved. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => json({ connections: await listAgentConnections(db(), await requireViewer(request)) }));
}

/** DELETE ?id= → ends one connection at once. Only the person it acts for can. */
export function DELETE(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const id = new URL(request.url).searchParams.get('id') ?? '';
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(id) || !(await endAgentConnection(db(), did, id))) throw new HttpError(404, 'No such connection');
    return json({ ok: true });
  });
}
