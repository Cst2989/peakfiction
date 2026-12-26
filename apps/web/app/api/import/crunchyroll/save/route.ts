import { isStatus, saveCrunchyroll } from '@peakfiction/server';
import type { CrunchyPick } from '@peakfiction/server';
import { bodyOf, db, forget, handle, json, repoSession, requireViewer } from '../../../../../lib/server';

export const dynamic = 'force-dynamic';

/** POST { items: [{ titleId, status, progress }], offset? } → { saved, failed, skipped, next }: saves what the reader confirmed, a slice at a time. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    const body = await bodyOf(request);
    const fields = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const picks: CrunchyPick[] = [];
    for (const item of Array.isArray(fields.items) ? fields.items.slice(0, 3000) : []) {
      if (typeof item !== 'object' || item === null) continue;
      const f = item as Record<string, unknown>;
      if (typeof f.titleId !== 'number' || !Number.isSafeInteger(f.titleId) || f.titleId <= 0 || !isStatus(f.status)) continue;
      const progress = typeof f.progress === 'number' && Number.isSafeInteger(f.progress) && f.progress >= 0 ? Math.min(f.progress, 100_000) : 0;
      picks.push({ titleId: f.titleId, status: f.status, progress });
    }
    const from = typeof fields.offset === 'number' && Number.isSafeInteger(fields.offset) && fields.offset >= 0 ? fields.offset : 0;
    const result = await saveCrunchyroll(db(), await repoSession(did), picks, from);
    // What this person sees next should include what was just added.
    forget('feed:', 'discover:popular', 'person:', 'challenge:', `rec:${did}:`, `news:${did}`);
    return json(result);
  });
}
