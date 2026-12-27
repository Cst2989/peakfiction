import { listPeak, listPopular, listSeason } from '@peakfiction/server';
import { cached, db, handle, json, requireReader, wantsFresh } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { popular, peak, season }: what people here have most, and the anime airing now. Only for someone signed in. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    await requireReader(request);
    const fresh = await wantsFresh(request);
    // The season only changes when the catalog is refreshed; what people add changes all the time.
    const season = await cached('discover:season', 3600, () => listSeason(db()));
    const popular = await cached('discover:popular', 60, () => listPopular(db(), 20), { skipRead: fresh });
    const peak = await cached('discover:peak', 60, () => listPeak(db(), 10), { skipRead: fresh });
    return json({ popular, peak, season });
  });
}
