import { endAppSession } from '@peakfiction/server';
import { SESSION_COOKIE, db, forget, handle, json, requireViewer, tokenOf } from '../../../../lib/server';

/** Ends this browser's or phone's session. Other devices stay signed in. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    await requireViewer(request);
    const found = tokenOf(request);
    if (found) {
      await endAppSession(db(), found.token);
      forget(`session:${found.token}`);
    }
    const res = json({ ok: true });
    res.headers.set('set-cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    return res;
  });
}
