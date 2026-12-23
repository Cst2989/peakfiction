import { createAppSession, redeemLoginCode } from '@peakfiction/server';
import { HttpError, bodyOf, db, handle, json } from '../../../../lib/server';

/** POST { code } → { token }. The phone app swaps its one-time code for a session. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const body = await bodyOf(request);
    const code = typeof body === 'object' && body !== null && 'code' in body && typeof body.code === 'string' ? body.code : '';
    const did = await redeemLoginCode(db(), code);
    if (!did) throw new HttpError(400, 'That sign-in code has expired. Sign in again.');
    const { token } = await createAppSession(db(), did);
    return json({ token });
  });
}
