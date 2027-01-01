// Keeping an account out, and clearing out what an account left behind.
import { sql, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';

let known: { dids: Set<string>; until: number } | null = null;

/** Whether this account is kept out. The list is read at most once a minute. */
export async function isBlocked(db: Db, did: string): Promise<boolean> {
  if (!known || known.until < Date.now()) {
    const rows = await db.select({ did: schema.blocked.did }).from(schema.blocked);
    known = { dids: new Set(rows.map((r) => r.did)), until: Date.now() + 60_000 };
  }
  return known.dids.has(did);
}

/**
 * Removes everything we hold about an account: its entries, lists, goals, who it follows,
 * its sessions and its name. Used when the account is deleted or taken down on the network,
 * and when we block it. Their own repository is theirs and is not touched.
 */
export async function removeAccount(db: Db, did: string): Promise<void> {
  await db.execute(sql`delete from list_item where did = ${did}`);
  await db.execute(sql`delete from list where did = ${did}`);
  await db.execute(sql`delete from goal where did = ${did}`);
  await db.execute(sql`delete from entry where did = ${did}`);
  await db.execute(sql`delete from follow where did = ${did} or subject = ${did}`);
  await db.execute(sql`delete from follow_sync where did = ${did}`);
  await db.execute(sql`delete from app_session where did = ${did}`);
  await db.execute(sql`delete from login_code where did = ${did}`);
  // The assistants it had connected lose their way in too.
  await db.execute(sql`delete from agent_token where did = ${did}`);
  await db.execute(sql`delete from agent_code where did = ${did}`);
  await db.execute(sql`delete from oauth_session where did = ${did}`);
  await db.execute(sql`delete from member_day where did = ${did}`);
  await db.execute(sql`delete from member_feature where did = ${did}`);
  await db.execute(sql`delete from member where did = ${did}`);
  await db.execute(sql`delete from actor where did = ${did}`);
}

/**
 * Every account we hold something of. The network's stream reports each account deleted anywhere,
 * thousands a day, and almost none are ours: checking against this list first means a stranger's
 * deletion costs nothing, instead of ten deletes against the database.
 */
export async function heldAccounts(db: Db): Promise<Set<string>> {
  const rows = (await db.execute(sql`
    select did from actor union select did from entry union select did from list union select did from goal
    union select did from follow_sync union select did from app_session union select did from oauth_session`)) as unknown as Array<{ did: string }>;
  return new Set(rows.map((r) => r.did));
}

/** Keeps an account out from now on and removes what it already put here. */
export async function blockAccount(db: Db, did: string, reason: string | null = null): Promise<void> {
  await db.insert(schema.blocked).values({ did, reason }).onConflictDoNothing();
  known = null;
  await removeAccount(db, did);
}

export async function unblockAccount(db: Db, did: string): Promise<void> {
  await db.execute(sql`delete from blocked where did = ${did}`);
  known = null;
}

/**
 * Reads one message of the event stream and returns the account id when it says that account
 * is gone for good: deleted by its owner or taken down by its host. A pause (deactivated) is not that.
 */
export function goneAccountOf(raw: string): string | null {
  if (!raw.includes('"kind":"account"') || !raw.includes('"active":false')) return null;
  let msg: unknown;
  try {
    msg = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof msg !== 'object' || msg === null) return null;
  const { kind, account } = msg as { kind?: unknown; account?: unknown };
  if (kind !== 'account' || typeof account !== 'object' || account === null) return null;
  const { did, active, status } = account as { did?: unknown; active?: unknown; status?: unknown };
  if (active !== false || (status !== 'deleted' && status !== 'takendown')) return null;
  return typeof did === 'string' && /^did:[a-z]+:[a-zA-Z0-9._:%-]{1,2000}$/.test(did) ? did : null;
}

/** Counts one request for `key` in the current minute, across every copy of the server, and returns the count so far. */
export async function takeHit(db: Db, key: string): Promise<number> {
  const slot = Math.floor(Date.now() / 60_000);
  const rows = (await db.execute(sql`
    insert into rate_hit (key, slot, count) values (${key.slice(0, 200)}, ${slot}, 1)
    on conflict (key, slot) do update set count = rate_hit.count + 1
    returning count`)) as unknown as Array<{ count: number }>;
  // Old minutes are of no use; swept now and then rather than on every request.
  if (Math.random() < 0.02) await db.execute(sql`delete from rate_hit where slot < ${slot - 5}`);
  return rows[0]?.count ?? 1;
}

/**
 * Runs `work` while holding a named lock that every copy of the server respects. Used when
 * a person's atproto tokens are renewed: two copies renewing at once would use the same
 * one-time token, and the account's server would then end the sign-in.
 * A holder that died gives the lock up after 20 seconds.
 */
export async function withLock<T>(db: Db, name: string, work: () => T | PromiseLike<T>): Promise<T> {
  const key = `lock:${name}`.slice(0, 300);
  const mine = `${Date.now() + 20_000}:${Math.random().toString(36).slice(2)}`;
  for (let tries = 0; tries < 80; tries++) {
    const got = (await db.execute(sql`
      insert into worker_state (key, value) values (${key}, ${mine})
      on conflict (key) do update set value = excluded.value, updated_at = now()
      where split_part(worker_state.value, ':', 1)::bigint < ${Date.now()}
      returning key`)) as unknown as unknown[];
    if (got.length > 0) break;
    if (tries === 79) throw new Error('Could not get the lock');
    await new Promise((r) => setTimeout(r, 150 + Math.random() * 150));
  }
  try {
    return await work();
  } finally {
    await db.execute(sql`delete from worker_state where key = ${key} and value = ${mine}`).catch(() => {});
  }
}
