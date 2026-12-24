import { PICK_GENRES, loadTagCounts, recommend } from '@peakfiction/server';
import { cached, db, handle, json, publicJson, viewerDid } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET ?media=anime|manga[&genre=…][&finished=1] → { stage, signals, needed, picks }: what to watch
 * or read next. From the reader's own scores when there are enough, well-loved titles otherwise.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const params = new URL(request.url).searchParams;
    const media = params.get('media') === 'manga' ? 'manga' as const : 'anime' as const;
    const asked = params.get('genre');
    const genre = PICK_GENRES.find((g) => g === asked) ?? null;
    const finished = params.get('finished') === '1';
    const did = await viewerDid(request);
    const counts = await cached('tagcounts', 3600, () => loadTagCounts(db()));
    const key = `${media}:${genre ?? ''}:${finished ? 1 : 0}`;
    // Signed out, everyone gets the same list, so it can be kept by the browser and the network edge too.
    if (!did) return publicJson(await cached(`rec:anon:${key}`, 3600, () => recommend(db(), null, { media, genre, finished }, counts)), 600);
    return json(await cached(`rec:${did}:${key}`, 300, () => recommend(db(), did, { media, genre, finished }, counts)));
  });
}
