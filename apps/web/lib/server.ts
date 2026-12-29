// What every route handler needs: the database, the config, the OAuth client,
// and who is asking. One of each per server process.
import { connect } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { InputError, InvalidRecordError, NeedsNewSignInError, NotFoundError, countUse, createOAuthClient, isAdmin, loadConfig, sessionDid, takeHit } from '@peakfiction/server';
import type { Config, UsageEvent } from '@peakfiction/server';

type OAuthClient = ReturnType<typeof createOAuthClient>;
const globals = globalThis as typeof globalThis & { __pf?: { db: Db; config: Config; oauth: OAuthClient } };

export function app() {
  if (!globals.__pf) {
    const db = connect().db;
    const config = loadConfig();
    let oauth: OAuthClient | null = null;
    globals.__pf = {
      db,
      config,
      // Made on first use: most requests only read, and a cold server answers them sooner without it.
      get oauth() {
        return (oauth ??= createOAuthClient(config, db));
      },
    };
  }
  return globals.__pf;
}
export const db = (): Db => app().db;

export const SESSION_COOKIE = 'pf_session';
/** Set when a web sign-in starts and checked when it ends, so both happen in the same browser. */
export const LOGIN_COOKIE = 'pf_login';

export function cookieOf(request: Request, name: string): string | null {
  const match = (request.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${name}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch {
    return null;
  }
}

/** The session token: a cookie in browsers, a bearer token from the phone app. */
export function tokenOf(request: Request): { token: string; from: 'cookie' | 'bearer' } | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return { token: auth.slice(7).trim(), from: 'bearer' };
  const match = (request.headers.get('cookie') ?? '').includes(`${SESSION_COOKIE}=`);
  const token = match ? cookieOf(request, SESSION_COOKIE) : null;
  return token ? { token, from: 'cookie' } : null;
}

// Written once by each fresh copy of the server: how long it took from starting to being able to
// answer. A first visit that feels slow shows up here in the logs as a large number.
const boot = globalThis as typeof globalThis & { __pfBoot?: true };
if (!boot.__pfBoot) {
  boot.__pfBoot = true;
  console.log(`server copy ready ${Math.round(process.uptime() * 1000)} ms after start`);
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

// A brake on the costly doors that need no sign-in. Each copy of the server counts on its own,
// so the true ceiling is this times the number of copies: it stops a loop, not a determined crowd.
const hits: Map<string, { n: number; until: number }> = ((globalThis as typeof globalThis & { __pfHits?: Map<string, { n: number; until: number }> }).__pfHits ??= new Map());

/** The caller's address as the host reports it. Never trusted for anything but counting. */
export const callerOf = (request: Request): string =>
  request.headers.get('x-nf-client-connection-ip') ?? (request.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() ?? 'unknown';

/**
 * Allows `perMinute` requests a minute for one caller on one kind of request; past that, 429.
 * Counted in the database, so every copy of the server counts together. `local` keeps the count
 * inside this copy only: for requests so frequent that a database trip each would cost more than it saves.
 */
export async function limit(request: Request, kind: string, perMinute: number, opts: { local?: boolean } = {}): Promise<void> {
  const key = `${kind}:${callerOf(request) || 'unknown'}`;
  const now = Date.now();
  const hit = hits.get(key);
  if (!hit || hit.until < now) {
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
    if (hits.size > 5000) hits.clear();
    hits.set(key, { n: 1, until: now + 60_000 });
  } else {
    hit.n++;
    // Already over inside this copy alone: refused without asking the database.
    if (hit.n > perMinute) throw new HttpError(429, 'Too many requests. Wait a minute and try again.');
  }
  if (opts.local) return;
  let count = 0;
  try {
    count = await takeHit(db(), key);
  } catch (error) {
    // The count failing must not take the site down with it; this copy's own count still holds.
    console.error('rate count failed', error);
  }
  if (count > perMinute) throw new HttpError(429, 'Too many requests. Wait a minute and try again.');
}

/**
 * Who is asking, for pages that only read. Remembered for half a minute per session,
 * so a signed-out session can still read for that long. Anything that writes uses requireViewer, which always checks.
 */
export async function viewerDid(request: Request): Promise<string | null> {
  const found = tokenOf(request);
  // A token of ours is 43 characters; anything else is not looked up or remembered.
  if (!found || !/^[A-Za-z0-9_-]{43}$/.test(found.token)) return null;
  return cached(`session:${found.token}`, 30, () => sessionDid(db(), found.token));
}

/**
 * For reading what people here have done: their activity, libraries, lists and reviews.
 * Only someone signed in may. Answers behind this are never kept at the edge.
 */
export async function requireReader(request: Request): Promise<string> {
  const did = await viewerDid(request);
  if (!did) throw new HttpError(401, 'Sign in first');
  return did;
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
    let from: string | null = null;
    try {
      from = origin ? new URL(origin).host : null;
    } catch {
      from = null;
    }
    if (!from || !host || from !== host) throw new HttpError(403, 'Request did not come from this site');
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
 * and may hand out a slightly old one while it fetches a new one. `durable` shares that copy between
 * all of its locations, so the second reader anywhere gets it. Browsers ask again unless told otherwise.
 */
export const publicJson = (body: unknown, seconds: number, opts: { /** The same address answers differently signed in: keep the signed-out copy away from signed-in readers. */ signedOutOnly?: boolean; /** Let the browser keep its own copy this long. Only for answers that do not change with what the reader does. */ browserSeconds?: number } = {}): Response =>
  Response.json(body, {
    headers: {
      'cache-control': opts.browserSeconds ? `public, max-age=${opts.browserSeconds}` : 'public, max-age=0, must-revalidate',
      'netlify-cdn-cache-control': `public, durable, s-maxage=${seconds}, stale-while-revalidate=${seconds * 5}`,
      'netlify-vary': opts.signedOutOnly ? `query,cookie=${SESSION_COOKIE},header=authorization` : 'query',
    },
  });

/**
 * Whether to skip the remembered answer. Only for someone signed in, who has just changed
 * something: otherwise anyone could make every request the slow kind by adding a word to the address.
 */
export async function wantsFresh(request: Request): Promise<boolean> {
  return new URL(request.url).searchParams.has('fresh') && (await viewerDid(request)) !== null;
}

/**
 * A handle or account id from an address. Handles are the same in any case, account ids are not:
 * folding an id's case would let a wrong-case address store "nobody" under the real one's key.
 */
export function refOf(raw: string): { ref: string; key: string } {
  let ref: string;
  try {
    ref = decodeURIComponent(raw);
  } catch {
    throw new HttpError(400, 'That address is not valid');
  }
  return { ref, key: ref.startsWith('did:') ? ref : ref.toLowerCase() };
}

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

/**
 * Adds to today's total for a feature, and when `who` is given notes that this member used it today.
 * Never fails the request it is called from.
 */
export const track = (event: UsageEvent, detail = '', by = 1, who: string | null = null): Promise<void> => countUse(db(), event, detail, by, who);

/**
 * Only for the accounts named in ADMIN_DIDS. Everyone else is told the page does not exist,
 * so the address says nothing about what is behind it.
 */
export async function requireAdmin(request: Request): Promise<string> {
  const did = await viewerDid(request);
  if (!isAdmin(loadConfig(), did) || did === null) throw new HttpError(404, 'Not found');
  return did;
}
