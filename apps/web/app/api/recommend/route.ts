import { PICK_GENRES, PICKS_PAGE, loadTagCounts, picksAt, recommendOrder } from '@peakfiction/server';
import { cached, db, handle, json, publicJson, viewerDid, track } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET ?media=anime|manga[&genre=…][&finished=1][&offset=10] → { stage, signals, needed, picks, next }:
 * what to watch or read next, ten at a time. From the reader's own scores when there are enough,
 * well-loved titles otherwise.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(request.url).searchParams;
    const media = params.get('media') === 'manga' ? 'manga' as const : 'anime' as const;
    const asked = params.get('genre');
    const genre = PICK_GENRES.find((g) => g === asked) ?? null;
    const finished = params.get('finished') === '1';
    const from = Number(params.get('offset') ?? 0);
    const offset = Number.isSafeInteger(from) && from > 0 ? from : 0;
    const did = await viewerDid(request);
    // The first page of each choice of filters, so paging down a list does not count again.
    if (did && offset === 0) await track('picks', [media, genre ? `genre:${genre}` : null, finished ? 'finished' : null].filter(Boolean).join(', '), 1, did);
    const counts = await cached('tagcounts', 3600, () => loadTagCounts(db()));
    const key = `${did ?? 'anon'}:${media}:${genre ?? ''}:${finished ? 1 : 0}`;
    // The order is worked out once and kept; each page then only reads its own ten titles.
    const { order, ...base } = await cached(`rec:${key}`, did ? 300 : 3600, () => recommendOrder(db(), did, { media, genre, finished }, counts));
    const picks = await cached(`rec:${key}:${offset}`, did ? 300 : 3600, () => picksAt(db(), order, offset, PICKS_PAGE));
    const body = { ...base, picks, next: offset + PICKS_PAGE < order.length ? offset + PICKS_PAGE : null };
    // Signed out, everyone gets the same list, so it can be kept by the browser and the network edge too.
    return did ? json(body) : publicJson(body, 600, { signedOutOnly: true });
  });
}
