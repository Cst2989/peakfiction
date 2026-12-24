import { newsFor } from '@peakfiction/server';
import { cached, db, handle, json, viewerDid } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { items }: what came out for the titles the signed-in person follows. Empty when signed out. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await viewerDid(request);
    if (!did) return json({ items: [] });
    return json({ items: await cached(`news:${did}`, 300, () => newsFor(db(), did)) });
  });
}
