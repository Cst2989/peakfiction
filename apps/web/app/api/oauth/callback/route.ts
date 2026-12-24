import { createAppSession, createLoginCode, handleOf, isAllowedAppRedirect, refreshProfile, syncFollows, syncRepo, upsertActor } from '@peakfiction/server';
import { SESSION_COOKIE, app } from '../../../../lib/server';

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
    try {
      const parsed: unknown = state ? JSON.parse(state) : null;
      const candidate = typeof parsed === 'object' && parsed !== null && 'appRedirect' in parsed ? parsed.appRedirect : null;
      if (typeof candidate === 'string' && isAllowedAppRedirect(config, candidate)) appRedirect = candidate;
    } catch {
      appRedirect = null;
    }
    // The handle is public information; a failure here must not block sign-in.
    const handleName = await handleOf(session);
    await upsertActor(db, session.did, handleName ? { handle: handleName } : {});
    // Their public name and picture. Sign-in does not depend on it.
    await refreshProfile(db, session.did, { force: true }).catch(() => {});
    // Bring in what they already have. Sign-in still succeeds if this fails; the indexer catches up.
    await syncRepo(db, session).catch((error: unknown) => console.error('could not read existing entries', error));
    // Who they follow on Bluesky, to order their feed. The feed still works without it.
    await syncFollows(db, session).catch((error: unknown) => console.error('could not read follows', error));

    if (appRedirect) {
      const back = new URL(appRedirect);
      back.searchParams.set('code', await createLoginCode(db, session.did));
      return Response.redirect(back, 302);
    }
    const { token, expiresAt } = await createAppSession(db, session.did);
    const secure = config.publicUrl.startsWith('https://') ? '; Secure' : '';
    return new Response(null, {
      status: 302,
      headers: {
        location: `${config.publicUrl}/my-fiction`,
        'set-cookie': `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`,
      },
    });
  } catch (error) {
    console.error('sign-in callback failed', error);
    return fail(appRedirect);
  }
}
