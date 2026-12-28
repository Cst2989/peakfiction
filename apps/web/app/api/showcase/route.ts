import { listShowcase } from '@peakfiction/server';
import { cached, db, handle, publicJson } from '../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → { anime, manga }: widely known titles with covers, for the welcome page. The same for everyone, so it is kept for a day. */
export function GET(): Promise<Response> {
  return handle(async () => publicJson(await cached('showcase:v4', 86400, () => listShowcase(db())), 86400));
}
