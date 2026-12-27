import { createAppSession, createLoginCode, handleOf, isAllowedAppRedirect, isAppChallenge, isBlocked, refreshProfile, syncFollows, syncRepo, upsertActor } from '@peakfiction/server';
import { LOGIN_COOKIE, SESSION_COOKIE, app, cookieOf } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/** Where the person's server sends them back after they approve or refuse. */
export async function GET(request: Request): Promise<Response> {
  const { oauth, config, db } = app();
  const fail = (target: string | null) => {
    const back = new URL(target ?? `${config.publicUrl}/more`);
    back.searchParams.set('error', 'Sign-in did not finish. Try again.');
    return Response.redirect(back, 302);
  };
  let appRedirect: string | null = null;
  try {
    const { session, state } = await oauth.callback(new URL(request.url).searchParams);
    let challenge: string | null = null;
    let nonce: string | null = null;
    try {
      const parsed: unknown = state ? JSON.parse(state) : null;
      const field = (name: string): unknown => (typeof parsed === 'object' && parsed !== null && name in parsed ? (parsed as Record<string, unknown>)[name] : null);
      const candidate = field('appRedirect');
      if (typeof candidate === 'string' && isAllowedAppRedirect(config, candidate)) appRedirect = candidate;
      const c = field('challenge');
      if (isAppChallenge(c)) challenge = c;
      const n = field('nonce');
      if (typeof n === 'string') nonce = n;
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
    // Their public name and picture. Sign-in does not depend on it.
    await refreshProfile(db, session.did, { force: true }).catch(() => {});
    // Bring in what they already have. Sign-in still succeeds if this fails; the indexer catches up.
    await syncRepo(db, session).catch((error: unknown) => console.error('could not read existing entries', error));
    // Who they follow on Bluesky, to order their feed. The feed still works without it.
    await syncFollows(db, session).catch((error: unknown) => console.error('could not read follows', error));

    if (appRedirect) {
      const back = new URL(appRedirect);
      back.searchParams.set('code', await createLoginCode(db, session.did, challenge ?? ''));
      return Response.redirect(back, 302);
    }
    const { token, expiresAt } = await createAppSession(db, session.did);
    const secure = config.publicUrl.startsWith('https://') ? '; Secure' : '';
    const headers = new Headers({ location: `${config.publicUrl}/my-fiction` });
    headers.append('set-cookie', `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`);
    headers.append('set-cookie', `${LOGIN_COOKIE}=; Path=/api/oauth; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
    return new Response(null, { status: 302, headers });
  } catch (error) {
    console.error('sign-in callback failed', error);
    return fail(appRedirect);
  }
}
