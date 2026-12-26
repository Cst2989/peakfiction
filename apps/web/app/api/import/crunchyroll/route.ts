import { parseCrunchyGroups, previewCrunchyroll } from '@peakfiction/server';
import { bodyOf, db, handle, json, requireViewer } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** POST { groups } → { found, matches, unmatched }: what a Crunchyroll history would add. Saves nothing. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const body = await bodyOf(request);
    const groups = parseCrunchyGroups(typeof body === 'object' && body !== null ? (body as Record<string, unknown>).groups : null);
    return json(await previewCrunchyroll(db(), did, groups));
  });
}
