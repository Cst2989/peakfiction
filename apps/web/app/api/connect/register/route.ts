import { registerAgentClient } from '@peakfiction/server';
import { db, limit } from '../../../../lib/server';
import { answering, open, preflight } from '../../../../lib/connect';

export const dynamic = 'force-dynamic';

/**
 * POST { client_name, redirect_uris } → { client_id, … }: an assistant introduces itself before it asks
 * anyone for access. Open to all, and it grants nothing: the person still has to approve on our page.
 */
export function POST(request: Request): Promise<Response> {
  return answering(async () => {
    await limit(request, 'connect-register', 10);
    const raw = await request.text();
    let body: unknown = null;
    try {
      body = raw.length <= 20_000 ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }
    const client = await registerAgentClient(db(), body);
    return open({ client_id: client.id, client_name: client.name, redirect_uris: client.redirectUris, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }, 201);
  });
}
export const OPTIONS = preflight;
