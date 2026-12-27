// The outside model that may choose a 3x3 pick from our shortlist.
//
// It is sent the names and tags of the nine titles and of the shortlist, and nothing about
// the person. It can only choose an id from the shortlist: recommendFromGrid ignores any other answer.
import { sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import type { Reranker } from './recommend';

const SYSTEM = `You recommend anime and manga. You are given nine titles one person loves and a shortlist of titles they have not seen. Choose the one shortlist title this person is most likely to love. Prefer a pick that fits the nine as a whole over one that only resembles a single title, and weigh the rating when two fit equally well. Then say why in one sentence of at most 30 words, spoken to the person as "you", naming what the pick shares with their nine. Do not mention ratings, tags or the shortlist. Choose only an id that is on the shortlist.`;

const SCHEMA = {
  type: 'object',
  properties: { id: { type: 'integer' }, reason: { type: 'string' } },
  required: ['id', 'reason'],
  additionalProperties: false,
} as const;

type Answer = { stop_reason?: unknown; content?: unknown };
const textOf = (body: Answer): string | null => {
  if (!Array.isArray(body.content)) return null;
  for (const block of body.content as unknown[]) {
    if (typeof block === 'object' && block !== null && 'type' in block && block.type === 'text' && 'text' in block && typeof block.text === 'string') return block.text;
  }
  return null;
};

/** A reranker backed by a Claude model. Any failure returns null, and our own pick stands. */
export function claudeReranker(opts: { apiKey: string; model: string }): Reranker {
  return async (input) => {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': opts.apiKey, 'anthropic-version': '2026-10-21' },
      // Netlify gives a request about ten seconds on the plan in use; leave room for the rest of it.
      signal: AbortSignal.timeout(7000),
      body: JSON.stringify({
        model: opts.model,
        max_tokens: 1500,
        system: SYSTEM,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: JSON.stringify({ kind: input.media, loved: input.grid, shortlist: input.shortlist.map((s) => ({ id: s.id, name: s.name, rating: s.outside, tags: s.tags })) }) }],
      }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as Answer;
    if (body.stop_reason !== 'end_turn') return null;
    const text = textOf(body);
    if (!text) return null;
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null || !('id' in parsed) || typeof parsed.id !== 'number') return null;
    const reason = 'reason' in parsed && typeof parsed.reason === 'string' ? parsed.reason.trim() : '';
    return { id: parsed.id, reason: reason || undefined, model: opts.model };
  };
}

/** How the paid model is set up, read from the environment. */
export type AiSettings = { /** A key is set, so the paid model can be used at all. */ enabled: boolean; apiKey: string | null; model: string; /** Picks a person gets per day, or null while the limit is switched off. */ limit: number | null };

/**
 * Feature flag: GRID_AI_DAILY_LIMIT_ON=1 turns the per-person daily limit on. It is off by
 * default, which suits testing. Turn it on before the site is open to the public, or one
 * person can spend without bound.
 */
export function aiSettings(env: Record<string, string | undefined>): AiSettings {
  const apiKey = env.ANTHROPIC_API_KEY || null;
  const limitOn = env.GRID_AI_DAILY_LIMIT_ON === '1';
  const limit = Number(env.GRID_AI_DAILY_LIMIT ?? 20);
  return { enabled: apiKey !== null, apiKey, model: env.GRID_AI_MODEL || 'claude-haiku-5-5', limit: limitOn ? (Number.isFinite(limit) && limit >= 0 ? Math.floor(limit) : 20) : null };
}

/** What a person is shown about the paid model: whether it is on, and how many picks they have used today. */
export type AiUse = { enabled: boolean; used: number; limit: number | null };

const EVERYONE = '*';
/** Paid picks a day across all people. Always on, unlike the per-person limit: it is the backstop on the bill. */
export const AI_EVERYONE_DAILY = 500;
const today = (): string => new Date().toISOString().slice(0, 10);

/** How many paid picks a person has had today (UTC). */
export async function aiUsedToday(db: Db, did: string): Promise<number> {
  const rows = (await db.execute(sql`select count from ai_use where did = ${did} and day = ${today()}`)) as unknown as Array<{ count: number }>;
  return rows[0]?.count ?? 0;
}

/**
 * Counts one use of the paid model for a person today, and says whether they may have it.
 * With no limit every use is counted and allowed. With one, a use past it is refused and not
 * counted: the caller then answers with our own model, which costs nothing.
 */
export async function takeAiTurn(db: Db, did: string, limit: number | null, everyoneLimit: number = AI_EVERYONE_DAILY): Promise<{ allowed: boolean; used: number }> {
  const within = limit === null ? sql`` : sql`where ai_use.count < ${limit}`;
  if (limit !== null && limit <= 0) return { allowed: false, used: await aiUsedToday(db, did) };
  // First the ceiling for everyone together, kept under a name no account can have. Accounts are
  // free to make, so a limit per person alone does not bound the bill.
  const all = (await db.execute(sql`
    insert into ai_use (did, day, count) values (${EVERYONE}, ${today()}, 1)
    on conflict (did, day) do update set count = ai_use.count + 1 where ai_use.count < ${everyoneLimit}
    returning count`)) as unknown as Array<{ count: number }>;
  if (!all[0]) return { allowed: false, used: await aiUsedToday(db, did) };
  const rows = (await db.execute(sql`
    insert into ai_use (did, day, count) values (${did}, ${today()}, 1)
    on conflict (did, day) do update set count = ai_use.count + 1 ${within}
    returning count`)) as unknown as Array<{ count: number }>;
  const row = rows[0];
  return row ? { allowed: true, used: row.count } : { allowed: false, used: await aiUsedToday(db, did) };
}
