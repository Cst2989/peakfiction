// The yearly challenge: how many anime and manga a person aims to finish in a year.
// The goal is a record in the person's own repository, keyed by the year. Progress is
// not stored anywhere: it is counted from their entries, so it can never drift.
import { Agent } from '@atproto/api';
import type { OAuthSession } from '@atproto/oauth-client-node';
import { and, desc, eq, schema, sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import type { Person } from './entries';
import { InputError } from './library';
import { GOAL_COLLECTION, parseGoalRecord } from './lexicon';
import type { GoalRecord } from './lexicon';
import { writing } from './lists';

const { goal, actor } = schema;

export const MAX_GOAL = 5000;
export type GoalInput = { anime: number | null; manga: number | null };
/** One side of a challenge. `goal` is null when the person set none for it. */
export type Tally = { goal: number | null; done: number };
export type Challenger = { person: Person; anime: Tally; manga: Tally };
export type Challenge = { year: number; mine: { anime: Tally; manga: Tally } | null; people: Challenger[]; joined: number };

export const isChallengeYear = (year: number): boolean => Number.isInteger(year) && year >= 2000 && year <= 2100;

/** Checks what a client sent. A missing, empty or zero number means no goal for that side. */
export function parseGoalInput(body: unknown): GoalInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw new InputError('Expected an object');
  const one = (value: unknown, what: string): number | null => {
    if (value === undefined || value === null || value === 0) return null;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new InputError(`The ${what} goal must be a whole number`);
    if (value > MAX_GOAL) throw new InputError(`The ${what} goal can be at most ${MAX_GOAL}`);
    return value;
  };
  const input = body as Record<string, unknown>;
  return { anime: one(input.anime, 'anime'), manga: one(input.manga, 'manga') };
}

/** Builds the record to store. Pure. */
export function buildGoalRecord(year: number, input: GoalInput, createdAt: string | null, now: Date): GoalRecord {
  const stamp = now.toISOString();
  return { $type: GOAL_COLLECTION, year, ...(input.anime ? { anime: input.anime } : {}), ...(input.manga ? { manga: input.manga } : {}), createdAt: createdAt ?? stamp, updatedAt: stamp };
}

/** Stores a validated goal record in the index. The key must be the record's own year. */
export async function indexGoal(db: Db, did: string, rkey: string, record: GoalRecord, cid: string | null): Promise<void> {
  if (String(record.year) !== rkey) return;
  const values = { did, year: record.year, anime: record.anime ?? null, manga: record.manga ?? null, createdAt: new Date(record.createdAt), updatedAt: new Date(record.updatedAt), cid, indexedAt: new Date() };
  const { did: _d, year: _y, ...set } = values;
  await db.insert(goal).values(values).onConflictDoUpdate({ target: [goal.did, goal.year], set });
}

export async function unindexGoal(db: Db, did: string, rkey: string): Promise<void> {
  await db.delete(goal).where(and(eq(goal.did, did), eq(goal.year, Number(rkey))));
}

/** Sets, changes or (with no numbers at all) removes the signed-in person's goal for a year. */
export async function setGoal(db: Db, session: OAuthSession, year: number, input: GoalInput, now = new Date()): Promise<void> {
  if (!isChallengeYear(year)) throw new InputError('No such year');
  const did = session.did;
  const rkey = String(year);
  const [current] = await db.select().from(goal).where(and(eq(goal.did, did), eq(goal.year, year)));
  const agent = new Agent(session);
  if (input.anime === null && input.manga === null) {
    if (current) await writing(() => agent.com.atproto.repo.deleteRecord({ repo: did, collection: GOAL_COLLECTION, rkey }));
    await unindexGoal(db, did, rkey);
    return;
  }
  const record = parseGoalRecord(buildGoalRecord(year, input, current?.createdAt.toISOString() ?? null, now));
  const res = await writing(() => agent.com.atproto.repo.putRecord({ repo: did, collection: GOAL_COLLECTION, rkey, record }));
  await indexGoal(db, did, rkey, record, res.data.cid);
}

// What counts: an entry marked completed whose finish date falls in the year.
// Entries with no finish date (most imported ones) count for no year.
const finishedIn = (year: number) => sql`e.status = 'completed' and e.finished_at >= make_date(${year}, 1, 1) and e.finished_at < make_date(${year + 1}, 1, 1)`;

/** How many anime and manga one person finished in a year. */
export async function finishedInYear(db: Db, did: string, year: number): Promise<{ anime: number; manga: number }> {
  const [row] = await db
    .select({ anime: sql<number>`count(*) filter (where t.media = 'anime')::int`, manga: sql<number>`count(*) filter (where t.media = 'manga')::int` })
    .from(sql`entry e join title t on t.id = e.title_id`)
    .where(sql`e.did = ${did} and ${finishedIn(year)}`);
  return { anime: row?.anime ?? 0, manga: row?.manga ?? 0 };
}

/** One person's goal and progress for a year, or null when they set no goal. */
export async function getGoalOf(db: Db, did: string, year: number): Promise<{ anime: Tally; manga: Tally } | null> {
  const [row] = await db.select().from(goal).where(and(eq(goal.did, did), eq(goal.year, year)));
  if (!row) return null;
  const done = await finishedInYear(db, did, year);
  return { anime: { goal: row.anime, done: done.anime }, manga: { goal: row.manga, done: done.manga } };
}

/** Everyone who set a goal for the year, with how far along they are. Furthest along first. */
export async function listChallengers(db: Db, year: number, limit = 50): Promise<{ people: Challenger[]; joined: number }> {
  const done = sql`(select count(*) filter (where t.media = 'anime')::int as anime, count(*) filter (where t.media = 'manga')::int as manga
    from entry e join title t on t.id = e.title_id where e.did = ${goal.did} and ${finishedIn(year)})`;
  const rows = await db
    .select({ goal, actor, doneAnime: sql<number>`d.anime`.as('done_anime'), doneManga: sql<number>`d.manga`.as('done_manga') })
    .from(goal)
    .leftJoin(actor, eq(actor.did, goal.did))
    .innerJoin(sql`lateral ${done} d`, sql`true`)
    .where(eq(goal.year, year))
    .orderBy(desc(sql`(d.anime + d.manga)::float8 / greatest(coalesce(${goal.anime}, 0) + coalesce(${goal.manga}, 0), 1)`), desc(sql`d.anime + d.manga`), goal.did)
    .limit(limit);
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(goal).where(eq(goal.year, year));
  return {
    joined: count?.n ?? 0,
    people: rows.map((r) => ({
      person: { did: r.goal.did, handle: r.actor?.handle ?? null, displayName: r.actor?.displayName ?? null, avatarUrl: r.actor?.avatarUrl ?? null },
      anime: { goal: r.goal.anime, done: r.doneAnime },
      manga: { goal: r.goal.manga, done: r.doneManga },
    })),
  };
}

/** The years before `before` in which a person set a goal, newest first, with how each ended. */
export async function listPastGoals(db: Db, did: string, before: number): Promise<Array<{ year: number; anime: Tally; manga: Tally }>> {
  // Written out by hand: inside these inner queries a bare "did" or "year" would mean the entry's or the title's, not the goal's.
  const done = (media: 'anime' | 'manga') => sql`(select count(*)::int from entry e join title t on t.id = e.title_id
    where e.did = g.did and t.media = ${media} and e.status = 'completed' and e.finished_at >= make_date(g.year, 1, 1) and e.finished_at < make_date(g.year + 1, 1, 1))`;
  const rows = (await db.execute(sql`
    select g.year, g.anime, g.manga, ${done('anime')} as done_anime, ${done('manga')} as done_manga
    from goal g where g.did = ${did} and g.year < ${before} order by g.year desc`)) as unknown as Array<{ year: number; anime: number | null; manga: number | null; done_anime: number; done_manga: number }>;
  return rows.map((r) => ({ year: r.year, anime: { goal: r.anime, done: r.done_anime }, manga: { goal: r.manga, done: r.done_manga } }));
}
