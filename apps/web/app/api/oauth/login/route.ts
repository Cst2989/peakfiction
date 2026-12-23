import { isAllowedAppRedirect } from '@peakfiction/server';
import { HttpError, app, handle } from '../../../../lib/server';

export const dynamic = 'force-dynamic';

/**
 * GET /api/oauth/login?handle=alice.example[&app_redirect=…]
 * Sends the person to their own server to approve access. The phone app adds
 * app_redirect: its own deep link, where the finished sign-in is handed back.
 */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const { oauth, config } = app();
    const params = new URL(request.url).searchParams;
    const handleName = (params.get('handle') ?? '').trim().replace(/^@/, '').toLowerCase();
    if (!/^[a-z0-9.-]{3,253}$/.test(handleName) && !handleName.startsWith('did:')) throw new HttpError(400, 'Enter your handle, such as name.bsky.social');
    const appRedirect = params.get('app_redirect');
    if (appRedirect && !isAllowedAppRedirect(config, appRedirect)) throw new HttpError(400, 'Unknown app');
    try {
      const url = await oauth.authorize(handleName, { state: JSON.stringify({ appRedirect }), scope: config.scope });
      return Response.redirect(url, 302);
    } catch (error) {
      console.error('sign-in could not start', error);
      const back = new URL(appRedirect ?? `${config.publicUrl}/more`);
      back.searchParams.set('error', 'We could not find that account. Check the handle and try again.');
      return Response.redirect(back, 302);
    }
  });
}
