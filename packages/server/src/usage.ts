// What gets used, for the person who runs the site. Feature use is kept as daily totals with no
// account attached; people are counted from what the index already holds.
import { schema, sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';

/** What may be counted. A name outside this list is ignored, so nothing unexpected can be written. */
export const USAGE_EVENTS = [
  'sign_in', 'entry_save', 'entry_remove', 'review', 'search',
  'grid_pick', 'picks', 'browse', 'feed',
  'list_create', 'list_change', 'list_remove', 'list_add', 'list_suggest',
  'share', 'import', 'import_saved', 'goal_set', 'agent_call',
] as const;
export type UsageEvent = (typeof USAGE_EVENTS)[number];
export const isUsageEvent = (v: unknown): v is UsageEvent => typeof v === 'string' && (USAGE_EVENTS as readonly string[]).includes(v);

/** Short, lower-case and plain, so a detail can never carry a name, an address or free text. */
export const usageDetail = (v: unknown): string => (typeof v === 'string' ? v.toLowerCase().replace(/[^a-z0-9:_, -]/g, '').slice(0, 40) : '');

/** Adds to today's total for one feature. Never fails the request it is called from. */
export async function countUse(db: Db, event: UsageEvent, detail = '', by = 1): Promise<void> {
  if (!Number.isSafeInteger(by) || by <= 0) return;
  try {
    await db.insert(schema.usageCount)
      .values({ day: sql`(now() at time zone 'utc')::date`, event, detail: usageDetail(detail), count: by })
      .onConflictDoUpdate({ target: [schema.usageCount.day, schema.usageCount.event, schema.usageCount.detail], set: { count: sql`${schema.usageCount.count} + ${by}` } });
  } catch (error) {
    console.error('could not count use', event, error);
  }
}

export const USAGE_SPANS = ['week', 'month', 'quarter'] as const;
export type UsageSpan = (typeof USAGE_SPANS)[number];
export const isUsageSpan = (v: unknown): v is UsageSpan => typeof v === 'string' && (USAGE_SPANS as readonly string[]).includes(v);

export type UsageReport = {
  by: UsageSpan;
  /** The first day of each period, oldest first, as YYYY-MM-DD in UTC. The last one is the period we are in. */
  periods: string[];
  /** One number per period. `total` is everyone known by the end of it. */
  people: { joined: number[]; active: number[]; total: number[] };
  /** What the index holds right now. */
  now: { people: number; entries: number; reviews: number; lists: number; signedIn: number };
  /** One row per feature and kind, with a count per period. */
  features: Array<{ event: string; detail: string; counts: number[] }>;
};

const STEP: Record<UsageSpan, string> = { week: '1 week', month: '1 month', quarter: '3 months' };

/** People and feature use over the last `count` weeks, months or quarters. */
export async function usageReport(db: Db, by: UsageSpan, count = 8): Promise<UsageReport> {
  const n = Math.min(Math.max(Math.trunc(count), 1), 24);
  const step = sql.raw(`interval '${STEP[by]}'`);
  const start = sql`date_trunc(${by}, now() at time zone 'utc')`;
  const periods = (await db.execute(sql`
    select to_char(p.s, 'YYYY-MM-DD') as start,
      (select count(*)::int from actor a where (a.created_at at time zone 'utc') >= p.s and (a.created_at at time zone 'utc') < p.s + ${step}) as joined,
      (select count(*)::int from actor a where (a.created_at at time zone 'utc') < p.s + ${step}) as total,
      (select count(distinct e.did)::int from entry e where (e.updated_at at time zone 'utc') >= p.s and (e.updated_at at time zone 'utc') < p.s + ${step}) as active
    from generate_series(${start} - ${n - 1} * ${step}, ${start}, ${step}) as p(s) order by p.s`)) as unknown as Array<{ start: string; joined: number; total: number; active: number }>;
  const first = periods[0]?.start ?? '1970-01-01';
  const used = (await db.execute(sql`
    select to_char(date_trunc(${by}, day::timestamp), 'YYYY-MM-DD') as start, event, detail, sum(count)::int as count
    from usage_count where day >= ${first}::date group by 1, 2, 3`)) as unknown as Array<{ start: string; event: string; detail: string; count: number }>;
  const at = new Map(periods.map((p, i) => [p.start, i]));
  const rows = new Map<string, { event: string; detail: string; counts: number[] }>();
  for (const u of used) {
    const i = at.get(u.start);
    if (i === undefined) continue;
    const key = `${u.event}\n${u.detail}`;
    const row = rows.get(key) ?? { event: u.event, detail: u.detail, counts: periods.map(() => 0) };
    row.counts[i] = u.count;
    rows.set(key, row);
  }
  const [now] = (await db.execute(sql`
    select (select count(*)::int from actor) as people, (select count(*)::int from entry) as entries,
      (select count(*)::int from entry where review is not null and review <> '') as reviews,
      (select count(*)::int from list) as lists,
      (select count(distinct did)::int from app_session where expires_at > now()) as "signedIn"`)) as unknown as Array<UsageReport['now']>;
  return {
    by,
    periods: periods.map((p) => p.start),
    people: { joined: periods.map((p) => p.joined), active: periods.map((p) => p.active), total: periods.map((p) => p.total) },
    now: now ?? { people: 0, entries: 0, reviews: 0, lists: 0, signedIn: 0 },
    features: [...rows.values()].sort((a, b) => a.event.localeCompare(b.event) || a.detail.localeCompare(b.detail)),
  };
}
