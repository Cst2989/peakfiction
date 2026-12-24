import { browseTerm, browseTitles } from '@peakfiction/server';
import { HttpError, cached, db, handle, publicJson } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET ?tag=… or ?creator=…, with &media=anime|manga and &offset= → { name, counts, items, next }:
 * titles that share a tag or a creator, the most widely known first. The same for everyone.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(request.url).searchParams;
    const tag = browseTerm(params.get('tag'));
    const creator = browseTerm(params.get('creator'));
    const by = tag ? { tag } : creator ? { creator } : null;
    if (!by) throw new HttpError(400, 'Say which tag or creator.');
    const media = params.get('media') === 'anime' ? 'anime' as const : 'manga' as const;
    const offset = Number(params.get('offset') ?? 0) || 0;
    const key = `browse:${tag ? 't' : 'c'}:${(tag ?? creator ?? '').toLowerCase()}:${media}:${offset}`;
    return publicJson(await cached(key, 600, () => browseTitles(db(), by, { media, offset })), 600);
  });
}
