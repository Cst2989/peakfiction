import { listFeed } from '@peakfiction/server';
import { cached, db, handle, publicJson } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET ?media=anime|manga&before=… → { items, next }: one page of recent activity from everyone.
 * The same for every visitor, so it is cached briefly. `fresh` (sent by someone who just
 * changed their library) skips the server's own copy.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(request.url).searchParams;
    const raw = params.get('media');
    const media = raw === 'anime' || raw === 'manga' ? raw : undefined;
    const before = (params.get('before') ?? '').slice(0, 500) || null;
    const page = await cached(`feed:${media ?? 'all'}:${before ?? ''}`, 20, () => listFeed(db(), { limit: 20, media, before }), { skipRead: params.has('fresh') });
    return publicJson(page, 20);
  });
}
