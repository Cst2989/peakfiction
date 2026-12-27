import { createAppSession, redeemLoginCode } from '@peakfiction/server';
import { HttpError, bodyOf, db, handle, json, limit } from '../../../../lib/server';

/** POST { code, verifier } → { token }. The phone app swaps its one-time code, with the secret it kept, for a session. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    await limit(request, 'exchange', 10);
    const body = await bodyOf(request);
    const text = (name: string): string => (typeof body === 'object' && body !== null && name in body && typeof (body as Record<string, unknown>)[name] === 'string' ? String((body as Record<string, unknown>)[name]) : '');
    const did = await redeemLoginCode(db(), text('code'), text('verifier'));
    if (!did) throw new HttpError(400, 'That sign-in code has expired. Sign in again.');
    const { token } = await createAppSession(db(), did);
    return json({ token });
  });
}
