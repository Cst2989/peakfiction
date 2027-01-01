import { ConnectError, exchangeAgentToken } from '@peakfiction/server';
import { db, limit } from '../../../../lib/server';
import { answering, open, preflight } from '../../../../lib/connect';

export const dynamic = 'force-dynamic';

/** POST (a form) → tokens: swaps the one-time code for an access token, or renews one. Never uses a cookie. */
export function POST(request: Request): Promise<Response> {
  return answering(async () => {
    await limit(request, 'connect-token', 30);
    const raw = await request.text();
    if (raw.length > 10_000) throw new ConnectError('invalid_request', 'Request too large.');
    const type = request.headers.get('content-type') ?? '';
    let form = new URLSearchParams(raw);
    if (type.includes('application/json')) {
      // Some assistants send JSON where the rules say a form. The fields are the same.
      try {
        const parsed: unknown = JSON.parse(raw);
        form = new URLSearchParams(typeof parsed === 'object' && parsed !== null ? Object.entries(parsed).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])) : []);
      } catch {
        throw new ConnectError('invalid_request', 'Body could not be read.');
      }
    }
    return open(await exchangeAgentToken(db(), form), 200, { pragma: 'no-cache' });
  });
}
export const OPTIONS = preflight;
