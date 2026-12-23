import { importMal } from '@peakfiction/server';
import { HttpError, bodyOf, db, handle, json, repoSession, requireViewer } from '../../../../lib/server';

const MAX_CHARS = 12_000_000;

/** POST { xml, offset? } → what was found, matched and saved. xml is the text of a MyAnimeList export. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const body = await bodyOf(request);
    const xml = typeof body === 'object' && body !== null && 'xml' in body && typeof body.xml === 'string' ? body.xml : '';
    if (!xml) throw new HttpError(400, 'Send the export file');
    if (xml.length > MAX_CHARS) throw new HttpError(413, 'That file is too large');
    if (!xml.includes('<myanimelist>')) throw new HttpError(400, 'That does not look like a MyAnimeList export');
    const from = typeof body === 'object' && body !== null && 'offset' in body && typeof body.offset === 'number' && Number.isSafeInteger(body.offset) && body.offset >= 0 ? body.offset : 0;
    return json(await importMal(db(), await repoSession(did), xml, from));
  });
}
