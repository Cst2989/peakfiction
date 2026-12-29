import { importAniList } from '@peakfiction/server';
import { bodyOf, db, handle, json, repoSession, requireViewer, track } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** POST { username, offset? } → what was found, matched and saved from that person's public AniList list. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const body = await bodyOf(request);
    const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const from = typeof fields.offset === 'number' && Number.isSafeInteger(fields.offset) && fields.offset >= 0 ? fields.offset : 0;
    const result = await importAniList(db(), await repoSession(did), fields.username, from);
    if (from === 0) await track('import', 'anilist', 1, did);
    await track('import_saved', 'anilist', result.saved, did);
    return json(result);
  });
}
