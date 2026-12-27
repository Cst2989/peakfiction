import { getCommunity } from '@peakfiction/server';
import { cached, db, handle, idParam, json, requireReader, wantsFresh } from '../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** GET → what everyone here made of the title: scores, reviews, who has it, what else they have. Only for someone signed in. */
export function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  return handle(async () => {
    await requireReader(request);
    const id = idParam((await params).id);
    const fresh = await wantsFresh(request);
    return json(await cached(`community:${id}`, 60, () => getCommunity(db(), id), { skipRead: fresh }));
  });
}
