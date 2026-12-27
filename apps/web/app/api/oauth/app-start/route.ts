import { newAppProof } from '@peakfiction/server';
import { handle, json, limit } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** POST → { verifier, challenge }: what the phone app needs before it opens sign-in. Nothing is stored. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    await limit(request, 'login', 10);
    return json(newAppProof());
  });
}
