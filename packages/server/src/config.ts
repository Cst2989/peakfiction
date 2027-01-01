export type Config = {
  /** Where people reach the web app, such as https://peakfiction.app. No trailing slash. */
  publicUrl: string;
  /** What we ask a person to allow at sign-in. */
  scope: string;
  /** Development only: a private identity directory and handle resolver. */
  plcUrl?: string;
  handleResolver?: string;
  allowHttp: boolean;
  /** The server where someone with no account makes one, without leaving our sign-in. */
  signUpServer: string;
  /** Deep-link prefixes the phone app may be sent back to after sign-in. */
  appRedirectPrefixes: string[];
  /** The accounts that may see how the site is used. Empty means nobody. */
  adminDids: string[];
};

/** Whether this account runs the site. */
export const isAdmin = (config: Config, did: string | null): boolean => did !== null && config.adminDids.includes(did);

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const publicUrl = (env.PUBLIC_URL ?? 'http://127.0.0.1:3100').replace(/\/+$/, '');
  return {
    publicUrl,
    scope: env.OAUTH_SCOPE || 'atproto repo:app.peakfiction.entry repo:app.peakfiction.list repo:app.peakfiction.goal',
    plcUrl: env.ATPROTO_PLC_URL || undefined,
    handleResolver: env.ATPROTO_HANDLE_RESOLVER || undefined,
    allowHttp: env.ATPROTO_ALLOW_HTTP === '1',
    // Bluesky's own server, or the private test network's in development.
    signUpServer: env.ATPROTO_HANDLE_RESOLVER || 'https://bsky.social',
    // exp:// is Expo Go: any project opened in it could receive the sign-in code, so it is only
    // ever allowed on a developer machine, whatever the setting says.
    appRedirectPrefixes: (env.APP_REDIRECT_PREFIXES || 'peakfiction://,exp://').split(',').map((s) => s.trim()).filter(Boolean).filter((p) => !p.startsWith('exp') || isLoopback(publicUrl)),
    adminDids: (env.ADMIN_DIDS ?? '').split(',').map((d) => d.trim()).filter((d) => /^did:(plc|web):[A-Za-z0-9._:%-]+$/.test(d)),
  };
}

export const isLoopback = (url: string): boolean => /^http:\/\/(127\.0\.0\.1|\[::1\]|localhost)(:\d+)?$/.test(url);
