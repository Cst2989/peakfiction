import { GridError, aiSettings, aiUsedToday, claudeReranker, loadTagCounts, recommendFromGrid, takeAiTurn } from '@peakfiction/server';
import { HttpError, bodyOf, cached, db, handle, json, requireViewer, track } from '../../../lib/server';

export const dynamic = 'force-dynamic';

const ids = (value: unknown, max: number): number[] =>
  Array.isArray(value) ? value.filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0).slice(0, max) : [];

/** GET → { ai: { enabled, used, limit } }: whether the AI pick is on, and how many of today's the reader has used. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const ai = aiSettings(process.env);
    return json({ ai: { enabled: ai.enabled, used: ai.enabled ? await aiUsedToday(db(), did) : 0, limit: ai.limit } });
  });
}

/**
 * POST { media, titles: nine ids, seen?: ids already shown } → { pick, model, ai }: one recommendation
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
    if (new Set(titles).size !== 9) throw new HttpError(400, 'Pick 9 different titles.');
    const counts = await cached('tagcounts', 3600, () => loadTagCounts(db()));
    const ai = aiSettings(process.env);
    // The paid model only when a key is set and the reader still has picks left today.
    const turn = ai.apiKey ? await takeAiTurn(db(), did, ai.limit) : { allowed: false, used: 0 };
    const rerank = ai.apiKey && turn.allowed ? claudeReranker({ apiKey: ai.apiKey, model: ai.model }) : undefined;
    try {
      const answer = await recommendFromGrid(db(), did, media, titles, counts, { seen, rerank });
      // A first pick, or another after one already shown, and who chose it: our own ranking or the model.
      await track('grid_pick', `${seen.length > 0 ? 'another pick' : 'first pick'}, ${rerank ? 'ai model' : 'own ranking'}`, 1, did);
      return json({ ...answer, ai: { enabled: ai.enabled, used: turn.used, limit: ai.limit } });
    } catch (error) {
      if (error instanceof GridError) throw new HttpError(400, error.message);
      throw error;
    }
  });
}
