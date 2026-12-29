import { parseEntryInput, removeEntry, saveEntry } from '@peakfiction/server';
import { bodyOf, db, forget, handle, idParam, json, repoSession, requireViewer, track } from '../../../../../lib/server';

type Ctx = { params: Promise<{ id: string }> };

/** PUT { status, progress, score, review } → { entry }. Writes to the person's repository, then the index. */
export function PUT(request: Request, { params }: Ctx): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const id = idParam((await params).id);
    const input = parseEntryInput(await bodyOf(request));
    const entry = await saveEntry(db(), await repoSession(did), id, input);
    await track('entry_save', entry.status, 1, did);
    if (entry.review) await track('review', '', 1, did);
    forget('feed:', 'discover:popular', 'discover:peak', `community:${id}`, 'review:', 'person:', 'challenge:', `rec:${did}:`, `news:${did}`);
    return json({ entry });
  });
}

/** DELETE → removes the entry from the person's repository and the index. */
export function DELETE(request: Request, { params }: Ctx): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    await removeEntry(db(), await repoSession(did), idParam((await params).id));
    await track('entry_remove', '', 1, did);
    forget('feed:', 'discover:popular', `rec:${did}:`, `news:${did}`);
    return json({ ok: true });
  });
}
