import { isUsageSpan, usageReport } from '@peakfiction/server';
import { cached, db, handle, json, requireAdmin } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET ?by=week|month|quarter → how many people there are and how much each feature is used, period by period.
 * Only for the accounts that run the site; anyone else gets "not found". Never kept at the edge.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    await requireAdmin(request);
    const asked = new URL(request.url).searchParams.get('by');
    const by = isUsageSpan(asked) ? asked : 'week';
    return json(await cached(`usage:${by}`, 30, () => usageReport(db(), by)));
  });
}
