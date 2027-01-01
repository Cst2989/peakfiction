// Shared by the endpoints an assistant calls while it signs in. They are called by other programs,
// never with a person's cookie, so any site may read them.
import { ConnectError } from '@peakfiction/server';

export const OPEN = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization, mcp-protocol-version', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' };
export const open = (body: unknown, status = 200, extra: Record<string, string> = {}): Response => Response.json(body, { status, headers: { ...OPEN, ...extra } });
export const preflight = (): Response => new Response(null, { status: 204, headers: OPEN });

/** Errors in the shape the OAuth rules give, so the assistant can tell what to do. Anything else is logged, not leaked. */
export async function answering(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ConnectError) return open({ error: error.code, error_description: error.message }, error.code === 'invalid_client' ? 401 : 400);
    if (typeof error === 'object' && error !== null && 'status' in error && error.status === 429) return open({ error: 'temporarily_unavailable', error_description: 'Too many requests. Wait a minute.' }, 429);
    console.error('connect request failed', error);
    return open({ error: 'server_error', error_description: 'Something went wrong on our side. Try again in a moment.' }, 500);
  }
}
