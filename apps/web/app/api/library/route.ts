import { listLibrary } from '@peakfiction/server';
import { HttpError, db, handle, json, viewerDid } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { items }: the signed-in person's library. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await viewerDid(request);
    if (!did) throw new HttpError(401, 'Sign in first');
    return json({ items: await listLibrary(db(), did) });
  });
}
