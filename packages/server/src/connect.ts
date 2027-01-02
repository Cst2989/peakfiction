// Sign-in for assistants (the MCP connector). An assistant such as Claude never sees a password or a
// site session: its owner approves it on a Peak Fiction page, and the assistant gets a token of its own
// that works only on the connector and only as that person. This is OAuth 2.1 with PKCE, written out
// because it is small: register, authorize, exchange the code, renew.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, lt, schema, sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';

const { agentClient, agentCode, agentToken } = schema;

/** What an assistant may be allowed: read what a signed-in person can see, and change its owner's lists. */
export const AGENT_SCOPES = ['read', 'write'] as const;
export type AgentScope = (typeof AGENT_SCOPES)[number];
/** An access token lasts this long; the assistant renews it quietly. */
export const AGENT_ACCESS_SECONDS = 3600;
/** Unused for this long, a connection ends and the person must approve again. Every use starts the count again. */
export const AGENT_REFRESH_DAYS = 365;
/**
 * An assistant that did not get our answer to a renewal (a dropped connection, a slow reply) sends the same
 * renewal again. For this long after the first, that is taken for a retry and answered, not for a stolen copy.
 */
const RETRY_SECONDS = 120;
const CODE_SECONDS = 300;
const MAX_REDIRECTS = 8;
/** Marks a token as an assistant's, so it can never be mistaken for a site session. */
const PREFIX = 'pfa_';

/** Thrown with the error word the OAuth rules name, and words fit to show. */
export class ConnectError extends Error {
  constructor(readonly code: 'invalid_request' | 'invalid_client' | 'invalid_grant' | 'invalid_redirect_uri' | 'invalid_client_metadata' | 'unsupported_grant_type' | 'invalid_scope', message: string) {
    super(message);
  }
}

const hash = (secret: string): string => createHash('sha256').update(secret).digest('hex');
const secret = (): string => randomBytes(32).toString('base64url');
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The addresses an approval may be sent back to: https anywhere, or plain http on the person's own machine. */
export function isRedirectUri(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length > 500) return false;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.hash !== '' || url.username !== '' || url.password !== '') return false;
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]');
}

const isLoopback = (url: URL): boolean => url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]');

/**
 * Whether `asked` is one of the addresses the assistant registered. It must match exactly, except that an
 * assistant running on the person's own machine picks a free port each time, so there the port may differ.
 */
export function redirectAllowed(registered: readonly string[], asked: string): boolean {
  if (!isRedirectUri(asked)) return false;
  if (registered.includes(asked)) return true;
  const want = new URL(asked);
  if (!isLoopback(want)) return false;
  return registered.some((r) => {
    const have = new URL(r);
    return isLoopback(have) && have.hostname === want.hostname && have.pathname === want.pathname && have.search === want.search;
  });
}

/** Which of the known scopes were asked for. Nothing asked means everything, as the assistant cannot know our names. */
export function parseScope(raw: string | null | undefined): AgentScope[] {
  const asked = (raw ?? '').split(/\s+/).filter((s) => s !== '');
  const known = AGENT_SCOPES.filter((s) => asked.includes(s));
  return asked.length === 0 || known.length === 0 ? [...AGENT_SCOPES] : known;
}

export type AgentClient = { id: string; name: string; redirectUris: string[] };

/** An assistant introduces itself. Open to anyone, so this grants nothing: it only fixes where an approval may return to. */
export async function registerAgentClient(db: Db, body: unknown): Promise<AgentClient> {
  if (!isObject(body)) throw new ConnectError('invalid_client_metadata', 'Send the client details as an object.');
  const uris = body.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > MAX_REDIRECTS || !uris.every(isRedirectUri)) throw new ConnectError('invalid_redirect_uri', 'redirect_uris must be 1 to 8 https addresses, or http on localhost.');
  // The name is shown to the person on the approval page: plain letters only, and never longer than a line.
  const name = (typeof body.client_name === 'string' ? body.client_name : '').replace(/[^\p{L}\p{N} '+-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'An assistant';
  const id = randomBytes(18).toString('base64url');
  // Registrations nobody approved are of no use after a day. Anyone may register, so they would pile up.
  await db.execute(sql`delete from agent_client c where c.created_at < now() - interval '1 day' and not exists (select 1 from agent_token t where t.client_id = c.id) and not exists (select 1 from agent_code k where k.client_id = c.id)`);
  await db.insert(agentClient).values({ id, name, redirectUris: uris });
  return { id, name, redirectUris: uris };
}

export async function getAgentClient(db: Db, id: string | null | undefined): Promise<AgentClient | null> {
  if (!id || id.length > 64) return null;
  const [row] = await db.select().from(agentClient).where(eq(agentClient.id, id));
  return row ? { id: row.id, name: row.name, redirectUris: row.redirectUris } : null;
}

export type AuthorizeRequest = { client: AgentClient; redirectUri: string; challenge: string; scope: AgentScope[]; state: string | null };

/**
 * Checks what an assistant sent the person's browser to the approval page with. Anything wrong here is
 * shown to the person and never sent on: the return address has not been proven yet.
 */
export async function parseAuthorize(db: Db, params: URLSearchParams): Promise<AuthorizeRequest> {
  const client = await getAgentClient(db, params.get('client_id'));
  if (!client) throw new ConnectError('invalid_client', 'This assistant is not known here. Remove the connection in the assistant and add it again.');
  const redirectUri = params.get('redirect_uri') ?? '';
  if (!redirectAllowed(client.redirectUris, redirectUri)) throw new ConnectError('invalid_redirect_uri', 'The assistant asked to be sent somewhere it did not register.');
  if (params.get('response_type') !== 'code') throw new ConnectError('invalid_request', 'Only the code flow is supported.');
  const challenge = params.get('code_challenge') ?? '';
  if (params.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) throw new ConnectError('invalid_request', 'The assistant must use PKCE with S256.');
  const state = params.get('state');
  if (state !== null && state.length > 1000) throw new ConnectError('invalid_request', 'state is too long.');
  return { client, redirectUri, challenge, scope: parseScope(params.get('scope')), state };
}

/** The person said yes: a one-time code for the assistant, good for five minutes. Returns where to send the browser. */
export async function approveAgent(db: Db, did: string, req: AuthorizeRequest): Promise<string> {
  const code = secret();
  await db.delete(agentCode).where(lt(agentCode.expiresAt, new Date()));
  await db.insert(agentCode).values({ codeHash: hash(code), clientId: req.client.id, did, redirectUri: req.redirectUri, challenge: req.challenge, scope: req.scope.join(' '), expiresAt: new Date(Date.now() + CODE_SECONDS * 1000) });
  const back = new URL(req.redirectUri);
  back.searchParams.set('code', code);
  if (req.state !== null) back.searchParams.set('state', req.state);
  return back.toString();
}

/** The person said no: the assistant is told so, at the address it registered. */
export function refuseAgent(req: AuthorizeRequest): string {
  const back = new URL(req.redirectUri);
  back.searchParams.set('error', 'access_denied');
  if (req.state !== null) back.searchParams.set('state', req.state);
  return back.toString();
}

export type AgentTokens = { access_token: string; token_type: 'Bearer'; expires_in: number; refresh_token: string; scope: string };

async function issue(db: Pick<Db, 'insert' | 'delete'>, grant: { grantId: string; clientId: string; did: string; scope: string }): Promise<AgentTokens> {
  const access = PREFIX + secret();
  const refresh = PREFIX + secret();
  const now = Date.now();
  // Tokens past their date are of no use to anyone but a thief.
  await db.delete(agentToken).where(lt(agentToken.expiresAt, new Date(now)));
  await db.insert(agentToken).values([
    { tokenHash: hash(access), kind: 'access', ...grant, expiresAt: new Date(now + AGENT_ACCESS_SECONDS * 1000) },
    { tokenHash: hash(refresh), kind: 'refresh', ...grant, expiresAt: new Date(now + AGENT_REFRESH_DAYS * 86_400_000) },
  ]);
  return { access_token: access, token_type: 'Bearer', expires_in: AGENT_ACCESS_SECONDS, refresh_token: refresh, scope: grant.scope };
}

const same = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** The token endpoint: a code for tokens, or a renewal. `form` is the posted fields. */
export async function exchangeAgentToken(db: Db, form: URLSearchParams): Promise<AgentTokens> {
  const grantType = form.get('grant_type');
  const clientId = form.get('client_id') ?? '';
  if (grantType === 'authorization_code') {
    const code = form.get('code') ?? '';
    const verifier = form.get('code_verifier') ?? '';
    if (code === '' || code.length > 200 || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) throw new ConnectError('invalid_grant', 'The code or its proof is missing.');
    // Taken out as it is read: a code works once, even when two requests race for it.
    const [row] = await db.delete(agentCode).where(eq(agentCode.codeHash, hash(code))).returning();
    if (!row || row.expiresAt.getTime() < Date.now()) throw new ConnectError('invalid_grant', 'The code is wrong, used or too old.');
    if (row.clientId !== clientId || row.redirectUri !== (form.get('redirect_uri') ?? '')) throw new ConnectError('invalid_grant', 'The code was given to a different assistant or address.');
    if (!same(createHash('sha256').update(verifier).digest('base64url'), row.challenge)) throw new ConnectError('invalid_grant', 'The proof does not match the one the sign-in began with.');
    return issue(db, { grantId: randomBytes(12).toString('base64url'), clientId: row.clientId, did: row.did, scope: row.scope });
  }
  if (grantType === 'refresh_token') {
    const token = form.get('refresh_token') ?? '';
    if (!token.startsWith(PREFIX) || token.length > 200) throw new ConnectError('invalid_grant', 'The renewal token is wrong.');
    const ended = new ConnectError('invalid_grant', 'The connection has ended. Connect again.');
    const [found] = await db.select().from(agentToken).where(eq(agentToken.tokenHash, hash(token)));
    if (!found || found.kind === 'access') throw ended;
    // One renewal or removal of a connection at a time, so that a connection removed while it is being renewed stays removed.
    const issued = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${found.grantId}))`);
      const [row] = await tx.select().from(agentToken).where(eq(agentToken.tokenHash, found.tokenHash));
      // A renewal token works once. One that comes back a second time was copied by someone: the real assistant
      // and the copy cannot be told apart, so the whole connection ends and the person approves again.
      if (!row || row.kind !== 'refresh' || row.expiresAt.getTime() < Date.now() || row.clientId !== clientId) {
        // The same renewal again within moments, from the same assistant, with the connection still alive: a retry.
        // It gets a pair of its own, and the pair the first answer carried stays good, whichever one arrived.
        const retry = row && row.kind === 'spent' && row.clientId === clientId && Date.now() - row.createdAt.getTime() < RETRY_SECONDS * 1000;
        if (retry) {
          const [alive] = await tx.select({ hash: agentToken.tokenHash }).from(agentToken).where(and(eq(agentToken.grantId, row.grantId), eq(agentToken.kind, 'refresh'))).limit(1);
          if (alive) return issue(tx, { grantId: row.grantId, clientId: row.clientId, did: row.did, scope: row.scope });
        }
        if (row) await tx.delete(agentToken).where(eq(agentToken.grantId, row.grantId));
        return null;
      }
      await tx.delete(agentToken).where(and(eq(agentToken.grantId, row.grantId), sql`${agentToken.kind} <> 'spent'`));
      await tx.insert(agentToken).values({ tokenHash: row.tokenHash, kind: 'spent', grantId: row.grantId, clientId: row.clientId, did: row.did, scope: row.scope, expiresAt: row.expiresAt });
      return issue(tx, { grantId: row.grantId, clientId: row.clientId, did: row.did, scope: row.scope });
    });
    if (!issued) throw ended;
    return issued;
  }
  throw new ConnectError('unsupported_grant_type', 'Only authorization_code and refresh_token are supported.');
}

export type AgentCaller = { did: string; scope: AgentScope[]; clientId: string };

/** Who an assistant's access token speaks for, or null. Site sessions are a different kind of token and never match. */
export async function agentCaller(db: Db, token: string | null | undefined): Promise<AgentCaller | null> {
  if (!token || !token.startsWith(PREFIX) || token.length > 200) return null;
  const [row] = await db.select().from(agentToken).where(and(eq(agentToken.tokenHash, hash(token)), eq(agentToken.kind, 'access')));
  if (!row || row.expiresAt.getTime() < Date.now()) return null;
  return { did: row.did, scope: parseScope(row.scope), clientId: row.clientId };
}

export type AgentConnection = { id: string; name: string; scope: AgentScope[]; /** When it was approved or last renewed. */ since: string };

/** The assistants a person has approved and that can still act for them. */
export async function listAgentConnections(db: Db, did: string): Promise<AgentConnection[]> {
  const rows = await db
    .select({ id: agentToken.grantId, name: agentClient.name, scope: agentToken.scope, since: agentToken.createdAt })
    .from(agentToken)
    .leftJoin(agentClient, eq(agentClient.id, agentToken.clientId))
    .where(and(eq(agentToken.did, did), eq(agentToken.kind, 'refresh'), sql`${agentToken.expiresAt} > now()`))
    .orderBy(agentToken.createdAt);
  return rows.map((r) => ({ id: r.id, name: r.name ?? 'An assistant', scope: parseScope(r.scope), since: r.since.toISOString() }));
}

/** Ends one connection: its tokens stop working at once. Only the person it acts for can end it. */
export async function endAgentConnection(db: Db, did: string, grantId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${grantId}))`);
    const gone = await tx.delete(agentToken).where(and(eq(agentToken.did, did), eq(agentToken.grantId, grantId))).returning({ hash: agentToken.tokenHash });
    return gone.length > 0;
  });
}

/** Whether any assistant can still act for this person. */
export async function hasAgentConnection(db: Db, did: string): Promise<boolean> {
  const [row] = await db.select({ hash: agentToken.tokenHash }).from(agentToken).where(and(eq(agentToken.did, did), eq(agentToken.kind, 'refresh'), sql`${agentToken.expiresAt} > now()`)).limit(1);
  return row !== undefined;
}

/** Ends every connection a person has: when they are kept out, or their account is gone. */
export async function endAllAgentConnections(db: Db, did: string): Promise<void> {
  await db.delete(agentToken).where(eq(agentToken.did, did));
  await db.delete(agentCode).where(eq(agentCode.did, did));
}

/** The places an approval is known to return to: Claude's own site, and an assistant on the person's own machine. */
const KNOWN_HOSTS = ['claude.ai', 'claude.com'];
export function isKnownReturn(redirectUri: string): boolean {
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    return false;
  }
  return isLoopback(url) || (url.protocol === 'https:' && KNOWN_HOSTS.includes(url.hostname));
}

/** What an assistant reads first to find out how to sign in. */
export function agentServerMetadata(site: string) {
  return {
    issuer: site,
    authorization_endpoint: `${site}/connect`,
    token_endpoint: `${site}/api/connect/token`,
    registration_endpoint: `${site}/api/connect/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [...AGENT_SCOPES],
  };
}

export function agentResourceMetadata(site: string) {
  return { resource: `${site}/api/mcp`, authorization_servers: [site], bearer_methods_supported: ['header'], scopes_supported: [...AGENT_SCOPES], resource_name: 'Peak Fiction' };
}
