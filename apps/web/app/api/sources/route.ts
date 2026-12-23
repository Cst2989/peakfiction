import { listSources } from '@peakfiction/server';
import { db, handle, json } from '../../../lib/server';

/** GET → { sources }: where the catalog comes from, with the credit each licence asks for. */
export function GET(): Promise<Response> {
  return handle(async () => json({ sources: await listSources(db()) }));
}
