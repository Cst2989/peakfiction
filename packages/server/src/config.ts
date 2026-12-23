export type Config = {
  /** Where people reach the web app, such as https://peakfiction.app. No trailing slash. */
  publicUrl: string;
  /** What we ask a person to allow at sign-in. */
  scope: string;
  /** Development only: a private identity directory and handle resolver. */
  plcUrl?: string;
  handleResolver?: string;
  allowHttp: boolean;
  /** Deep-link prefixes the phone app may be sent back to after sign-in. */
  appRedirectPrefixes: string[];
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const publicUrl = (env.PUBLIC_URL ?? 'http://127.0.0.1:3100').replace(/\/+$/, '');
  return {
    publicUrl,
    scope: env.OAUTH_SCOPE || 'atproto repo:app.peakfiction.entry repo:app.peakfiction.list repo:app.peakfiction.goal',
    plcUrl: env.ATPROTO_PLC_URL || undefined,
    handleResolver: env.ATPROTO_HANDLE_RESOLVER || undefined,
    allowHttp: env.ATPROTO_ALLOW_HTTP === '1',
    appRedirectPrefixes: (env.APP_REDIRECT_PREFIXES || 'peakfiction://,exp://').split(',').map((s) => s.trim()).filter(Boolean),
  };
}

export const isLoopback = (url: string): boolean => /^http:\/\/(127\.0\.0\.1|\[::1\]|localhost)(:\d+)?$/.test(url);
