import { MAX_QUERY, MIN_QUERY, searchTitles } from '@peakfiction/catalog';
import { searchPeople, statusesFor } from '@peakfiction/server';
import { HttpError, cached, db, handle, json, requireReader, limit, track } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET /api/search?q=… → { groups, people, library }. Adult titles are never returned here yet.
 * library maps a title id to the viewer's status for it, when signed in.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    // People are among the results, so searching is for someone signed in.
    const did = await requireReader(request);
    await limit(request, 'search', 90, { local: true });
    const q = (new URL(request.url).searchParams.get('q') ?? '').trim();
    if (q.length < MIN_QUERY || q.length > MAX_QUERY) throw new HttpError(400, `q must be ${MIN_QUERY} to ${MAX_QUERY} characters`);
    // How often people search. What they typed is not kept.
    await track('search', '', 1, did);
    const groups = await cached(`search:${q.toLowerCase()}`, 600, () => searchTitles(db(), q));
    const people = await cached(`people:${q.toLowerCase()}`, 60, () => searchPeople(db(), q));
    const statuses = await statusesFor(db(), did, groups.flatMap((g) => g.entries.map((e) => e.id)));
    return json({ groups, people, library: Object.fromEntries(statuses) });
  });
}
