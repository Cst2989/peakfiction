import { listPastGoals } from '@peakfiction/server';
import { HttpError, db, handle, json, viewerDid } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { years }: the signed-in person's challenges from earlier years, newest first, with how each ended. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await viewerDid(request);
    if (!did) throw new HttpError(401, 'Sign in first');
    return json({ years: await listPastGoals(db(), did, new Date().getUTCFullYear()) });
  });
}
