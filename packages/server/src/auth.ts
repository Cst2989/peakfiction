// Sign-in. The server is the OAuth client: it keeps each person's atproto
// tokens in the database and hands the browser or phone only an opaque session
// token. Nothing on the client can write to a repository on its own.
import { createHash, randomBytes } from 'node:crypto';
import { NodeOAuthClient } from '@atproto/oauth-client-node';
import type { NodeSavedSession, NodeSavedState } from '@atproto/oauth-client-node';
import { eq, lt, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { isLoopback } from './config';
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
  await db.insert(schema.appSession).values({ tokenHash: hash(token), did, expiresAt });
  return { token, expiresAt };
}

export async function sessionDid(db: Db, token: string | null | undefined): Promise<string | null> {
  if (!token || token.length > 200) return null;
  const [row] = await db.select().from(schema.appSession).where(eq(schema.appSession.tokenHash, hash(token)));
  if (!row || row.expiresAt.getTime() < Date.now()) return null;
  return row.did;
}

export async function endAppSession(db: Db, token: string): Promise<void> {
  await db.delete(schema.appSession).where(eq(schema.appSession.tokenHash, hash(token)));
}

/** A code the phone app swaps for a session. Works once, for two minutes. */
export async function createLoginCode(db: Db, did: string): Promise<string> {
  const code = newToken();
  await db.delete(schema.loginCode).where(lt(schema.loginCode.expiresAt, new Date()));
  await db.insert(schema.loginCode).values({ codeHash: hash(code), did, expiresAt: new Date(Date.now() + CODE_SECONDS * 1000) });
  return code;
}

export async function redeemLoginCode(db: Db, code: string): Promise<string | null> {
  if (!code || code.length > 200) return null;
  const [row] = await db.delete(schema.loginCode).where(eq(schema.loginCode.codeHash, hash(code))).returning();
  if (!row || row.expiresAt.getTime() < Date.now()) return null;
  return row.did;
}

/** Only deep links into our own app may receive a login code. */
export const isAllowedAppRedirect = (config: Config, url: string): boolean => config.appRedirectPrefixes.some((prefix) => url.startsWith(prefix));

/** The person's current handle, read from their repository. Null when it cannot be read. */
export async function handleOf(session: import('@atproto/oauth-client-node').OAuthSession): Promise<string | null> {
  try {
    const { Agent } = await import('@atproto/api');
    const repo = await new Agent(session).com.atproto.repo.describeRepo({ repo: session.did });
    return repo.data.handle;
  } catch {
    return null;
  }
}
