import { randomBytes } from 'node:crypto';
import { isAllowedAppRedirect, isAppChallenge, isPublicDidWeb, isSignInDid, sourceWord } from '@peakfiction/server';
import { HttpError, LOGIN_COOKIE, app, handle, limit } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET /api/oauth/login?handle=alice.example[&app_redirect=…&challenge=…]
 * GET /api/oauth/login?create=1: for someone with no account yet. They make one on Bluesky's
 * server and come back here signed in, so nobody has to find their own way back.
 * Sends the person to their own server to approve access. The phone app adds
 * app_redirect: its own deep link, where the finished sign-in is handed back,
 * and the challenge it got from /api/oauth/app-start.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    await limit(request, 'login', 10);
    const { oauth, config } = app();
    const params = new URL(request.url).searchParams;
    const handleName = (params.get('handle') ?? '').trim().replace(/^@/, '').toLowerCase();
    const create = params.get('create') === '1';
    if (create) {
      // Nothing to check: the address is ours, not typed by anyone.
    } else if (handleName.startsWith('did:') ? !isSignInDid(handleName) : !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(handleName) || handleName.length > 253) throw new HttpError(400, 'Enter your handle, such as name.bsky.social');
    if (!create && !(await isPublicDidWeb(handleName))) throw new HttpError(400, 'Enter your handle, such as name.bsky.social');
    const appRedirect = params.get('app_redirect');
    const challenge = params.get('challenge');
    if (appRedirect && !isAllowedAppRedirect(config, appRedirect)) throw new HttpError(400, 'Unknown app');
    if (appRedirect && !isAppChallenge(challenge)) throw new HttpError(400, 'Update the app to sign in');
    // The browser that starts a sign-in must be the one that finishes it: otherwise someone could
    // hand a person a finished sign-in to an account that is not theirs.
    const nonce = appRedirect ? null : randomBytes(18).toString('base64url');
    // Where they came from, when the link that brought them said: one short word, kept only for someone new.
    const from = appRedirect ? 'app' : sourceWord(params.get('from'));
    // Someone sent here by the page that approves an assistant goes back to it afterwards. Only that page, on this site.
    const asked = params.get('next');
    const next = !appRedirect && asked && asked.startsWith('/connect?') && asked.length <= 4000 ? asked : null;
    try {
      const url = await oauth.authorize(create ? config.signUpServer : handleName, { state: JSON.stringify({ appRedirect, challenge: appRedirect ? challenge : null, nonce, from, next }), scope: config.scope, ...(create ? { prompt: 'create' as const } : {}) });
      const headers = new Headers({ location: String(url) });
      if (nonce) headers.set('set-cookie', `${LOGIN_COOKIE}=${nonce}; Path=/api/oauth; HttpOnly; SameSite=Lax; Max-Age=900${config.publicUrl.startsWith('https://') ? '; Secure' : ''}`);
      return new Response(null, { status: 302, headers });
    } catch (error) {
      console.error('sign-in could not start', error);
      const back = new URL(appRedirect ?? `${config.publicUrl}/`);
      back.searchParams.set('error', create ? 'Bluesky could not start a new account just now. Try again in a minute.' : 'We could not find that account. Check the handle and try again.');
      // The app is reached through our own page: Android's browser can drop a redirect straight to an app.
      return Response.redirect(appRedirect ? `${config.publicUrl}/app-return?to=${encodeURIComponent(back.toString())}` : back, 302);
    }
  });
}
