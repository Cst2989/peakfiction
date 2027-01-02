// Sign-in. The server is the OAuth client: it keeps each person's atproto
// tokens in the database and hands the browser or phone only an opaque session
// token. Nothing on the client can write to a repository on its own.
import { createHash, randomBytes } from 'node:crypto';
import { NodeOAuthClient } from '@atproto/oauth-client-node';
import type { NodeSavedSession, NodeSavedState } from '@atproto/oauth-client-node';
import { and, eq, lt, sql, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { lookup } from 'node:dns/promises';
import { isLoopback } from './config';
import { withLock } from './moderation';
import type { Config } from './config';

const SESSION_DAYS = 60;
const CODE_SECONDS = 120;

export const callbackUrl = (config: Config): string => `${config.publicUrl}/api/oauth/callback`;

/** The document an authorization server reads to learn who is asking. Served at /oauth-client-metadata.json. */
export function clientMetadata(config: Config) {
  const redirect = callbackUrl(config);
  // On a developer machine there is no public URL to fetch metadata from, so
  // atproto lets the client describe itself in the client_id.
  const clientId = isLoopback(config.publicUrl)
    ? `http://localhost?redirect_uri=${encodeURIComponent(redirect)}&scope=${encodeURIComponent(config.scope)}`
    : `${config.publicUrl}/oauth-client-metadata.json`;
  return {
    client_id: clientId,
    client_name: 'Peak Fiction',
    client_uri: isLoopback(config.publicUrl) ? undefined : config.publicUrl,
    redirect_uris: [redirect] as [string],
    scope: config.scope,
    grant_types: ['authorization_code', 'refresh_token'] as ['authorization_code', 'refresh_token'],
    response_types: ['code'] as ['code'],
    application_type: 'web' as const,
    token_endpoint_auth_method: 'none' as const,
    dpop_bound_access_tokens: true,
  };
}

export function createOAuthClient(config: Config, db: Db): NodeOAuthClient {
  return new NodeOAuthClient({
    // One copy of the server at a time renews a person's tokens.
    requestLock: (name, fn) => withLock(db, name, fn),
    clientMetadata: clientMetadata(config) as ConstructorParameters<typeof NodeOAuthClient>[0]['clientMetadata'],
    allowHttp: config.allowHttp,
    ...(config.plcUrl ? { plcDirectoryUrl: config.plcUrl } : {}),
    ...(config.handleResolver ? { handleResolver: config.handleResolver } : {}),
    stateStore: {
      async get(key) {
        const [row] = await db.select().from(schema.oauthState).where(eq(schema.oauthState.key, key));
        return row?.value as NodeSavedState | undefined;
      },
      async set(key, value) {
        // A sign-in left unfinished for an hour is abandoned.
        await db.delete(schema.oauthState).where(lt(schema.oauthState.createdAt, new Date(Date.now() - 3_600_000)));
        await db.insert(schema.oauthState).values({ key, value }).onConflictDoUpdate({ target: schema.oauthState.key, set: { value } });
      },
      async del(key) {
        await db.delete(schema.oauthState).where(eq(schema.oauthState.key, key));
      },
    },
    sessionStore: {
      async get(did) {
        const [row] = await db.select().from(schema.oauthSession).where(eq(schema.oauthSession.did, did));
        return row?.value as NodeSavedSession | undefined;
      },
      async set(did, value) {
        await db.insert(schema.oauthSession).values({ did, value }).onConflictDoUpdate({ target: schema.oauthSession.did, set: { value, updatedAt: new Date() } });
      },
      async del(did) {
        await db.delete(schema.oauthSession).where(eq(schema.oauthSession.did, did));
      },
    },
  });
}

const newToken = (): string => randomBytes(32).toString('base64url');
const hash = (token: string): string => createHash('sha256').update(token).digest('hex');

/** Starts a session for a browser or phone and returns its token. Only the hash is stored. */
export async function createAppSession(db: Db, did: string): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  // Sessions past their date are of no use to anyone but a thief.
  await db.delete(schema.appSession).where(lt(schema.appSession.expiresAt, new Date()));
  await db.insert(schema.appSession).values({ tokenHash: hash(token), did, expiresAt });
  return { token, expiresAt };
}

export async function sessionDid(db: Db, token: string | null | undefined): Promise<string | null> {
  if (!token || token.length > 200) return null;
  const [row] = await db.select().from(schema.appSession).where(eq(schema.appSession.tokenHash, hash(token)));
  if (!row || row.expiresAt.getTime() < Date.now()) return null;
  return row.did;
}

/** Ends one session. Says whether that was the person's last one, so their atproto tokens can be given up too. */
export async function endAppSession(db: Db, token: string): Promise<{ did: string | null; last: boolean }> {
  const [row] = await db.delete(schema.appSession).where(eq(schema.appSession.tokenHash, hash(token))).returning();
  if (!row) return { did: null, last: false };
  const [left] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.appSession).where(eq(schema.appSession.did, row.did));
  return { did: row.did, last: (left?.n ?? 0) === 0 };
}

/** Whether this person is signed in on any browser or phone. */
export async function hasAppSession(db: Db, did: string): Promise<boolean> {
  const [row] = await db.select({ hash: schema.appSession.tokenHash }).from(schema.appSession).where(and(eq(schema.appSession.did, did), sql`${schema.appSession.expiresAt} > now()`)).limit(1);
  return row !== undefined;
}

const challengeOf = (verifier: string): string => createHash('sha256').update(verifier).digest('base64url');

/**
 * What the phone app asks for before it opens sign-in: a secret it keeps (`verifier`) and
 * its fingerprint (`challenge`), which travels with the sign-in. The one-time code only works
 * together with the secret, so another app that catches the code on its way back cannot use it.
 */
export function newAppProof(): { verifier: string; challenge: string } {
  const verifier = newToken();
  return { verifier, challenge: challengeOf(verifier) };
}
export const isAppChallenge = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(v);

/** A code the phone app swaps for a session. Works once, for two minutes, and only with the secret behind `challenge`. */
export async function createLoginCode(db: Db, did: string, challenge: string): Promise<string> {
  const code = newToken();
  await db.delete(schema.loginCode).where(lt(schema.loginCode.expiresAt, new Date()));
  await db.insert(schema.loginCode).values({ codeHash: hash(`${code}:${challenge}`), did, expiresAt: new Date(Date.now() + CODE_SECONDS * 1000) });
  return code;
}

export async function redeemLoginCode(db: Db, code: string, verifier: string): Promise<string | null> {
  if (!code || code.length > 200 || !verifier || verifier.length > 200) return null;
  const [row] = await db.delete(schema.loginCode).where(eq(schema.loginCode.codeHash, hash(`${code}:${challengeOf(verifier)}`))).returning();
  if (!row || row.expiresAt.getTime() < Date.now()) return null;
  return row.did;
}

/** An account id we are willing to look up: the two kinds atproto has, and never a bare address or a port. */
export const isSignInDid = (v: string): boolean => /^did:plc:[a-z2-7]{24}$/.test(v) || (/^did:web:[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(v) && v.length <= 300);

/** Only deep links into our own app may receive a login code. */
export const isAllowedAppRedirect = (config: Config, url: string): boolean => config.appRedirectPrefixes.some((prefix) => url.startsWith(prefix));

/**
 * The person's handle, only when it is proven both ways: their account names the handle, and
 * the handle's own domain names their account. A server can claim any handle for its accounts;
 * an unproven one is not stored, or anyone could take over someone else's profile address.
 */
export async function handleOf(oauth: NodeOAuthClient, did: string): Promise<string | null> {
  try {
    const found = await oauth.identityResolver.resolve(did, { noCache: true });
    return found.did === did && found.handle !== 'handle.invalid' ? found.handle : null;
  } catch {
    return null;
  }
}

const PRIVATE = [/^127\./, /^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^::1$/, /^f[cd][0-9a-f]{2}:/i, /^fe80:/i, /^::ffff:/i, /^::$/];

/**
 * For an account id that names a web address (did:web): whether that address is a public one.
 * Signing in makes the server fetch from it, and it must never be made to fetch from a private network.
 */
export async function isPublicDidWeb(did: string): Promise<boolean> {
  if (!did.startsWith('did:web:')) return true;
  try {
    const found = await lookup(did.slice('did:web:'.length), { all: true });
    return found.length > 0 && found.every((a) => !PRIVATE.some((p) => p.test(a.address)));
  } catch {
    return false;
  }
}
