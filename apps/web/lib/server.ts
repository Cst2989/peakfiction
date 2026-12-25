// What every route handler needs: the database, the config, the OAuth client,
// and who is asking. One of each per server process.
import { connect } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { InputError, InvalidRecordError, NeedsNewSignInError, NotFoundError, createOAuthClient, loadConfig, sessionDid } from '@peakfiction/server';
import type { Config } from '@peakfiction/server';

type OAuthClient = ReturnType<typeof createOAuthClient>;
const globals = globalThis as typeof globalThis & { __pf?: { db: Db; config: Config; oauth: OAuthClient } };

export function app() {
  if (!globals.__pf) {
    const db = connect().db;
    const config = loadConfig();
    globals.__pf = { db, config, oauth: createOAuthClient(config, db) };
  }
  return globals.__pf;
}
export const db = (): Db => app().db;

export const SESSION_COOKIE = 'pf_session';

/** The session token: a cookie in browsers, a bearer token from the phone app. */
export function tokenOf(request: Request): { token: string; from: 'cookie' | 'bearer' } | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return { token: auth.slice(7).trim(), from: 'bearer' };
  const cookie = request.headers.get('cookie') ?? '';
  const match = cookie.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  return match ? { token: decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)), from: 'cookie' } : null;
}

// A small memory inside one server process. It saves trips to the database, which
// is the slow part of every request. Each copy of the server has its own, so
// nothing here may be relied on to be fresh: only things that may be a little old go in.
type Kept = { value: unknown; until: number };
const kept: Map<string, Kept> = ((globalThis as typeof globalThis & { __pfKept?: Map<string, Kept> }).__pfKept ??= new Map());

/** Returns the remembered answer for `key` if it is younger than `seconds`, else works it out and remembers it. */
export async function cached<T>(key: string, seconds: number, work: () => Promise<T>, opts: { skipRead?: boolean } = {}): Promise<T> {
  const hit = kept.get(key);
  if (hit && hit.until > Date.now() && !opts.skipRead) return hit.value as T;
  const value = await work();
  kept.delete(key);
  kept.set(key, { value, until: Date.now() + seconds * 1000 });
  if (kept.size > 500) kept.delete(kept.keys().next().value as string);
  return value;
}

/** Drops remembered answers whose key starts with one of these, after something they show has changed. */
export function forget(...prefixes: string[]): void {
  for (const key of kept.keys()) if (prefixes.some((p) => key.startsWith(p))) kept.delete(key);
}

/**
 * Who is asking, for pages that only read. Remembered for half a minute per session,
 * so a signed-out session can still read for that long. Anything that writes uses requireViewer, which always checks.
 */
export async function viewerDid(request: Request): Promise<string | null> {
  const found = tokenOf(request);
  return found ? cached(`session:${found.token}`, 30, () => sessionDid(db(), found.token)) : null;
}

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/**
 * For requests that change something. Browsers send cookies along with
 * requests made by other sites, so a cookie session only counts when the
 * request comes from our own pages.
 */
export async function requireViewer(request: Request): Promise<string> {
  const found = tokenOf(request);
  const did = found ? await sessionDid(db(), found.token) : null;
  if (!found || !did) throw new HttpError(401, 'Sign in first');
  if (found.from === 'cookie' && request.method !== 'GET') {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (!origin || !host || new URL(origin).host !== host) throw new HttpError(403, 'Request did not come from this site');
  }
  return did;
}

/** The person's atproto session, refreshed if needed. 401 when they must sign in again. */
export async function repoSession(did: string) {
  try {
    return await app().oauth.restore(did);
  } catch {
    throw new HttpError(401, 'Your sign-in expired. Sign in again.');
  }
}

export const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/**
 * For answers that are the same for everyone. Netlify's network keeps a copy for `seconds`
 * and may hand out a slightly old one while it fetches a new one. Browsers always ask again.
 */
export const publicJson = (body: unknown, seconds: number): Response =>
  Response.json(body, {
    headers: {
      'cache-control': 'public, max-age=0, must-revalidate',
      'netlify-cdn-cache-control': `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * 5}`,
      'netlify-vary': 'query',
    },
  });

/** Runs a handler and turns known errors into clear responses. Unknown ones are logged, not leaked. */
export async function handle(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    if (error instanceof InputError || error instanceof InvalidRecordError) return json({ error: error.message }, 400);
    if (error instanceof NotFoundError) return json({ error: error.message }, 404);
    if (error instanceof NeedsNewSignInError) return json({ error: error.message }, 403);
    console.error('request failed', error);
    return json({ error: 'Something went wrong on our side. Try again in a moment.' }, 500);
  }
}

export async function bodyOf(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, 'Body must be JSON');
  }
}

export function idParam(raw: string): number {
  const id = Number(raw);
  if (!/^\d{1,15}$/.test(raw) || !Number.isSafeInteger(id) || id < 1) throw new HttpError(404, 'No such title');
  return id;
}
