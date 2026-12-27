import { getCommunity } from '@peakfiction/server';
import { cached, db, handle, idParam, publicJson, wantsFresh } from '../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → what everyone here made of the title: scores, reviews, who has it, what else they have. The same for everyone. */
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    const id = idParam((await params).id);
    const fresh = await wantsFresh(request);
    return publicJson(await cached(`community:${id}`, 60, () => getCommunity(db(), id), { skipRead: fresh }), 60);
  });
}
