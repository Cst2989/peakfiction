import { timingSafeEqual } from 'node:crypto';
import { drainJetstream } from '@peakfiction/server';
import { HttpError, db, handle, json } from '../../../../lib/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 26;

/**
 * POST /api/cron/index: catches the index up with the network for a few seconds.
 * Called on a schedule by the host (netlify/functions/index-network.mts), which
 * proves itself with CRON_SECRET. Without the secret set, the route is off.
 */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const secret = process.env.CRON_SECRET ?? '';
    const given = (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
    const ok = secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
    if (!ok) throw new HttpError(404, 'Not found');
    return json(await drainJetstream(db(), { endpoint: process.env.JETSTREAM_URL, forMs: 15_000 }));
  });
}
