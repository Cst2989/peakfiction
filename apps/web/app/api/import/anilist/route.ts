import { importAniList } from '@peakfiction/server';
import { bodyOf, db, handle, json, repoSession, requireViewer } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** POST { username, offset? } → what was found, matched and saved from that person's public AniList list. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const body = await bodyOf(request);
    const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const from = typeof fields.offset === 'number' && Number.isSafeInteger(fields.offset) && fields.offset >= 0 ? fields.offset : 0;
    return json(await importAniList(db(), await repoSession(did), fields.username, from));
  });
}
