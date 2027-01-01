import { endAllAgentConnections, endAppSession } from '@peakfiction/server';
import { SESSION_COOKIE, app, db, forget, handle, json, requireViewer, tokenOf } from '../../../../lib/server';

/** Ends this browser's or phone's session. Other devices stay signed in. */
export function POST(request: Request): Promise<Response> {
  return handle(async () => {
    await requireViewer(request);
    const found = tokenOf(request);
    if (found) {
      const ended = await endAppSession(db(), found.token);
      forget(`session:${found.token}`);
      // Signed out everywhere: give up the keys to their account too, so nothing of theirs is left with us.
      if (ended.did && ended.last) {
        await app().oauth.revoke(ended.did).catch((error: unknown) => console.error('could not give up atproto tokens', error));
        // The assistants they connected go with it: signed out everywhere means nothing can still act for them.
        await endAllAgentConnections(db(), ended.did);
      }
    }
    const res = json({ ok: true });
    res.headers.set('set-cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    return res;
  });
}
