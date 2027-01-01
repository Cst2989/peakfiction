import { createAppSession, createLoginCode, handleOf, isAllowedAppRedirect, isAppChallenge, isBlocked, refreshProfile, syncRepo, touchMember, upsertActor } from '@peakfiction/server';
import { LOGIN_COOKIE, SESSION_COOKIE, app, cookieOf, track } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** Where the person's server sends them back after they approve or refuse. */
export async function GET(request: Request): Promise<Response> {
  const { oauth, config, db } = app();
  // The phone app is reached through a page of ours, never by a redirect straight to the app's
  // address. Android's browser can drop such a redirect when no tap led to it, and then shows
  // nothing. Our page tries the hand-over itself and has a button for when that is refused.
  const toApp = (back: URL) => Response.redirect(`${config.publicUrl}/app-return?to=${encodeURIComponent(back.toString())}`, 302);
  const fail = (target: string | null) => {
    const back = new URL(target ?? `${config.publicUrl}/`);
    back.searchParams.set('error', 'Sign-in did not finish. Try again.');
    return target ? toApp(back) : Response.redirect(back, 302);
  };
  let appRedirect: string | null = null;
  try {
    const { session, state } = await oauth.callback(new URL(request.url).searchParams);
    let challenge: string | null = null;
    let nonce: string | null = null;
    let from: string | null = null;
    let next: string | null = null;
    try {
      const parsed: unknown = state ? JSON.parse(state) : null;
      const field = (name: string): unknown => (typeof parsed === 'object' && parsed !== null && name in parsed ? (parsed as Record<string, unknown>)[name] : null);
      const candidate = field('appRedirect');
      if (typeof candidate === 'string' && isAllowedAppRedirect(config, candidate)) appRedirect = candidate;
      const c = field('challenge');
      if (isAppChallenge(c)) challenge = c;
      const n = field('nonce');
      if (typeof n === 'string') nonce = n;
      const f = field('from');
      if (typeof f === 'string') from = f;
      const x = field('next');
      // Back to the page that approves an assistant, and nowhere else: never to another site.
      if (typeof x === 'string' && x.startsWith('/connect?') && x.length <= 4000) next = x;
    } catch {
      appRedirect = null;
    }
    // A phone sign-in needs the app's proof; a web one must finish in the browser that started it.
    if (appRedirect ? challenge === null : nonce === null || nonce.length < 16 || cookieOf(request, LOGIN_COOKIE) !== nonce) {
      await oauth.revoke(session.did).catch(() => {});
      return fail(appRedirect);
    }
    if (await isBlocked(db, session.did)) {
      await oauth.revoke(session.did).catch(() => {});
      return fail(appRedirect);
    }
    // Only a handle proven to be theirs is kept; a failure here must not block sign-in.
    const handleName = await handleOf(oauth, session.did);
    await upsertActor(db, session.did, { handle: handleName });
    await touchMember(db, session.did, from);
    // Their name and picture, and what they already have, at the same time and inside a time limit:
    // sign-in never waits on a large library. What is not read here the indexer brings in, and the
    // feed reads who they follow when it first opens.
    await Promise.all([
      refreshProfile(db, session.did, { force: true }).catch(() => {}),
      syncRepo(db, session, { deadline: Date.now() + 6000 }).catch((error: unknown) => console.error('could not read existing entries', error)),
    ]);

    if (appRedirect) {
      const back = new URL(appRedirect);
      await track('sign_in', 'app', 1, session.did);
      back.searchParams.set('code', await createLoginCode(db, session.did, challenge ?? ''));
      return toApp(back);
    }
    await track('sign_in', 'web', 1, session.did);
    const { token, expiresAt } = await createAppSession(db, session.did);
    const secure = config.publicUrl.startsWith('https://') ? '; Secure' : '';
    const headers = new Headers({ location: `${config.publicUrl}${next ?? '/'}` });
    headers.append('set-cookie', `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`);
    headers.append('set-cookie', `${LOGIN_COOKIE}=; Path=/api/oauth; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
    return new Response(null, { status: 302, headers });
  } catch (error) {
    console.error('sign-in callback failed', error);
    return fail(appRedirect);
  }
}
