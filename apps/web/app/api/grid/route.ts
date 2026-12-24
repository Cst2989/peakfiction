import { GridError, claudeReranker, loadTagCounts, recommendFromGrid, takeAiTurn } from '@peakfiction/server';
import { HttpError, bodyOf, cached, db, handle, json, requireViewer } from '../../../lib/server';

export const dynamic = 'force-dynamic';

const ids = (value: unknown, max: number): number[] =>
  Array.isArray(value) ? value.filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0).slice(0, max) : [];

/**
 * POST { media, titles: nine ids, seen?: ids already shown } → { pick, model }: one recommendation
 * from nine titles out of the reader's own library. `model` says who chose: "peak" is our own.
 */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const body = await bodyOf(request);
    if (typeof body !== 'object' || body === null) throw new HttpError(400, 'Send the nine titles.');
    const media = 'media' in body && body.media === 'manga' ? 'manga' as const : 'anime' as const;
    const titles = ids('titles' in body ? body.titles : null, 9);
    const seen = ids('seen' in body ? body.seen : null, 200);
    const counts = await cached('tagcounts', 3600, () => loadTagCounts(db()));
    const apiKey = process.env.ANTHROPIC_API_KEY;
    const limit = Number(process.env.GRID_AI_DAILY_LIMIT ?? 20) || 0;
    // The paid model only when a key is set and the reader still has picks left today.
    const rerank = apiKey && (await takeAiTurn(db(), did, limit)) ? claudeReranker({ apiKey, model: process.env.GRID_AI_MODEL || 'claude-haiku-5-5' }) : undefined;
    try {
      return json(await recommendFromGrid(db(), did, media, titles, counts, { seen, rerank }));
    } catch (error) {
      if (error instanceof GridError) throw new HttpError(400, error.message);
      throw error;
    }
  });
}
