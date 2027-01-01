// What gets used, for the person who runs the site. Feature use is kept as daily totals with no
// account attached; people are counted from what the index already holds.
import { sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';

/** What may be counted. A name outside this list is ignored, so nothing unexpected can be written. */
export const USAGE_EVENTS = [
  'sign_in', 'entry_save', 'entry_remove', 'review', 'search',
  'grid_pick', 'picks', 'browse', 'feed',
  'list_create', 'list_change', 'list_remove', 'list_add', 'list_suggest',
  'share', 'import', 'import_saved', 'goal_set', 'agent_call', 'agent_connect',
] as const;
export type UsageEvent = (typeof USAGE_EVENTS)[number];
export const isUsageEvent = (v: unknown): v is UsageEvent => typeof v === 'string' && (USAGE_EVENTS as readonly string[]).includes(v);

/** Short, lower-case and plain, so a detail can never carry a name, an address or free text. */
export const usageDetail = (v: unknown): string => (typeof v === 'string' ? v.toLowerCase().replace(/[^a-z0-9:_, -]/g, '').slice(0, 40) : '');

const TODAY = sql`(now() at time zone 'utc')::date`;

/**
 * Adds to today's total for one feature and, when `who` is given, notes that this member used it today:
 * one row per member per feature, not one per use. Never fails the request it is called from.
 */
export async function countUse(db: Db, event: UsageEvent, detail = '', by = 1, who: string | null = null): Promise<void> {
  if (!Number.isSafeInteger(by) || by <= 0) return;
  try {
    // One statement, so counting costs one trip to the database however much it writes.
    await db.execute(sql`
      with total as (
        insert into usage_count (day, event, detail, count) values (${TODAY}, ${event}, ${usageDetail(detail)}, ${by})
        on conflict (day, event, detail) do update set count = usage_count.count + ${by}
      )
      insert into member_feature (did, event, first_day, last_day, days, uses)
      select ${who}, ${event}, ${TODAY}, ${TODAY}, 1, ${by} where ${who}::text is not null
      on conflict (did, event) do update set
        uses = member_feature.uses + ${by},
        days = member_feature.days + (case when member_feature.last_day < ${TODAY} then 1 else 0 end),
        last_day = ${TODAY}`);
  } catch (error) {
    console.error('could not count use', event, error);
  }
}

/** A short plain word for where someone came from: "reddit", "bsky.app". Anything else is dropped. */
export const sourceWord = (v: unknown): string | null => {
  const word = typeof v === 'string' ? v.toLowerCase().replace(/^www\./, '').replace(/[^a-z0-9._-]/g, '').slice(0, 40) : '';
  return word === '' ? null : word;
};

/**
 * Notes that a member opened the app today, and makes them a member the first time. `source` is
 * only kept for someone new. Never fails the request it is called from.
 */
export async function touchMember(db: Db, did: string, source: string | null = null): Promise<void> {
  try {
    await db.execute(sql`
      with today as (
        insert into member_day (did, day) values (${did}, ${TODAY}) on conflict do nothing returning 1
      )
      insert into member (did, joined_day, last_day, active_days, source) values (${did}, ${TODAY}, ${TODAY}, 1, ${sourceWord(source)})
      on conflict (did) do update set last_day = ${TODAY}, active_days = member.active_days + (select count(*) from today)`);
  } catch (error) {
    console.error('could not note a visit', error);
  }
}

export const USAGE_SPANS = ['week', 'month', 'quarter'] as const;
export type UsageSpan = (typeof USAGE_SPANS)[number];
export const isUsageSpan = (v: unknown): v is UsageSpan => typeof v === 'string' && (USAGE_SPANS as readonly string[]).includes(v);

/** How many members we are aiming for, and by when. Change these when the plan changes. */
export const MEMBER_GOALS: ReadonlyArray<{ by: string; target: number; label: string }> = [
  { by: '2027-03-31', target: 1000, label: 'End of Q1 2027' },
  { by: '2027-12-31', target: 10000, label: 'End of Q4 2027' },
];

/** Someone has to have been here this long before we can say whether they stayed. */
const KEEP_AFTER = sql.raw('21');
const KEEP_UNTIL = sql.raw('42');

export type UsageReport = {
  by: UsageSpan;
  /** Today, in UTC, as YYYY-MM-DD. */
  today: string;
  /** The first day of each period, oldest first. The last one is the period we are in. */
  periods: string[];
  goals: Array<{ by: string; target: number; label: string }>;
  /** One number per period. `returning` were active and had joined in an earlier period; `total` is everyone by the end of it. */
  members: { now: number; joined: number[]; active: number[]; returning: number[]; total: number[]; /** New members a week, averaged over the last four whole weeks. */ weeklyPace: number };
  /** People who opened the app today, in the last 7 days and in the last 28. */
  pulse: { day: number; week: number; month: number };
  /** What the index holds right now. */
  now: { entries: number; reviews: number; lists: number };
  /** Each step counts the members who reached it and every step before it. */
  funnel: Array<{ step: string; count: number }>;
  /** Members grouped by when they joined, and how many of them were active one, two … six periods later. Null where that time has not come yet. */
  cohorts: { unit: 'week' | 'month'; rows: Array<{ start: string; size: number; kept: Array<number | null> }> };
  /**
   * For each feature: of the members who used it in their first week, how many were still here three to six
   * weeks in, against those who did not use it. Only members who joined long enough ago to tell.
   */
  aha: { eligible: number; kept: number; rows: Array<{ event: string; did: number; didKept: number; not: number; notKept: number }> };
  /** Of members active in the last 28 days, how many days they came; and who has stopped coming. */
  habit: { days: [number, number, number, number, number]; quiet14: number; quiet30: number; oneDay: number };
  /** Per feature: members who ever used it, who used it in the current period, who used it on two or more days, and uses per period. */
  features: Array<{ event: string; members: number; recent: number; repeat: number; counts: number[]; kinds: Array<{ detail: string; counts: number[] }> }>;
  sources: Array<{ source: string; joined: number; activated: number; returned: number }>;
  /** The members who use the app most, by days active in the last 28. */
  strongest: Array<{ did: string; handle: string | null; displayName: string | null; joined: string; days28: number; activeDays: number; entries: number; reviews: number; lists: number; features: number }>;
};

const STEP: Record<UsageSpan, string> = { week: '1 week', month: '1 month', quarter: '3 months' };
type Row = Record<string, unknown>;
const n = (v: unknown): number => (typeof v === 'number' ? v : Number(v ?? 0)) || 0;
const t = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Everything the admin page shows, for the last `count` weeks, months or quarters. Totals throughout; only `strongest` names anyone. */
export async function usageReport(db: Db, by: UsageSpan, count = 8): Promise<UsageReport> {
  const shown = Math.min(Math.max(Math.trunc(count), 1), 24);
  const step = sql.raw(`interval '${STEP[by]}'`);
  const start = sql`date_trunc(${by}, now() at time zone 'utc')`;
  const run = async (query: ReturnType<typeof sql>): Promise<Row[]> => (await db.execute(query)) as unknown as Row[];

  const periods = await run(sql`
    select to_char(p.s, 'YYYY-MM-DD') as start,
      (select count(*)::int from member m where m.joined_day >= p.s::date and m.joined_day < (p.s + ${step})::date) as joined,
      (select count(*)::int from member m where m.joined_day < (p.s + ${step})::date) as total,
      (select count(distinct d.did)::int from member_day d where d.day >= p.s::date and d.day < (p.s + ${step})::date) as active,
      (select count(distinct d.did)::int from member_day d join member m on m.did = d.did
        where d.day >= p.s::date and d.day < (p.s + ${step})::date and m.joined_day < p.s::date) as returning
    from generate_series(${start} - ${shown - 1}::int * ${step}, ${start}, ${step}) as p(s) order by p.s`);
  const first = t(periods[0]?.start) || '1970-01-01';
  const current = t(periods[periods.length - 1]?.start) || first;

  const [head = {}] = await run(sql`
    select to_char(${TODAY}, 'YYYY-MM-DD') as today,
      (select count(*)::int from member) as members,
      (select count(*)::int from member_day where day = ${TODAY}) as day,
      (select count(distinct did)::int from member_day where day > ${TODAY} - 7) as week,
      (select count(distinct did)::int from member_day where day > ${TODAY} - 28) as month,
      (select count(*)::int from member where joined_day >= date_trunc('week', ${TODAY})::date - 28 and joined_day < date_trunc('week', ${TODAY})::date) as last4,
      (select count(*)::int from entry) as entries,
      (select count(*)::int from entry where review is not null and review <> '') as reviews,
      (select count(*)::int from list) as lists,
      (select count(*)::int from member where last_day between ${TODAY} - 29 and ${TODAY} - 14) as quiet14,
      (select count(*)::int from member where last_day < ${TODAY} - 29) as quiet30,
      (select count(*)::int from member where active_days = 1 and joined_day < ${TODAY} - 7) as one_day`);

  const [steps = {}] = await run(sql`
    with e as (select did, count(*) as saved from entry group by did),
      w as (select did, count(distinct date_trunc('week', day)) as weeks from member_day group by did),
      m as (select m.did, m.active_days, coalesce(e.saved, 0) as saved, coalesce(w.weeks, 0) as weeks from member m left join e on e.did = m.did left join w on w.did = m.did)
    select count(*)::int as joined,
      count(*) filter (where saved >= 1)::int as saved1,
      count(*) filter (where saved >= 1 and active_days >= 2)::int as day2,
      count(*) filter (where saved >= 10 and active_days >= 2)::int as saved10,
      count(*) filter (where saved >= 10 and active_days >= 2 and weeks >= 2)::int as week2,
      count(*) filter (where saved >= 10 and active_days >= 2 and weeks >= 4)::int as week4
    from m`);

  // Cohorts by week, or by month when the page is looking at months or quarters.
  const unit: 'week' | 'month' = by === 'week' ? 'week' : 'month';
  const unitStep = sql.raw(`interval '1 ${unit}'`);
  const gap = unit === 'week'
    ? sql`((a.p::date - c.c0::date) / 7)`
    : sql`(extract(year from age(a.p, c.c0)) * 12 + extract(month from age(a.p, c.c0)))::int`;
  const cohortRows = await run(sql`
    with c as (select did, date_trunc(${unit}, joined_day::timestamp) as c0 from member
        where joined_day >= (date_trunc(${unit}, now() at time zone 'utc') - 7 * ${unitStep})::date),
      a as (select distinct d.did, date_trunc(${unit}, d.day::timestamp) as p from member_day d join c on c.did = d.did)
    select to_char(c.c0, 'YYYY-MM-DD') as start, 0 as k, count(distinct c.did)::int as people from c group by 1
    union all
    select to_char(c.c0, 'YYYY-MM-DD'), ${gap} as k, count(distinct c.did)::int from c join a on a.did = c.did where a.p > c.c0 group by 1, 2`);
  const [clock = {}] = await run(sql`select to_char(date_trunc(${unit}, now() at time zone 'utc'), 'YYYY-MM-DD') as now_start`);
  const sizes = cohortRows.filter((r) => n(r.k) === 0).sort((x, y) => t(x.start).localeCompare(t(y.start)));
  const periodsBetween = (from: string, to: string): number => {
    const [fy = 0, fm = 1, fd = 1] = from.split('-').map(Number);
    const [ty = 0, tm = 1, td = 1] = to.split('-').map(Number);
    return unit === 'week' ? Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 604_800_000) : (ty - fy) * 12 + (tm - fm);
  };
  const cohorts = sizes.map((c) => {
    const elapsed = periodsBetween(t(c.start), t(clock.now_start));
    return {
      start: t(c.start),
      size: n(c.people),
      kept: [1, 2, 3, 4, 5, 6].map((k) => (k > elapsed ? null : n(cohortRows.find((r) => t(r.start) === t(c.start) && n(r.k) === k)?.people))),
    };
  });

  const ahaRows = await run(sql`
    with el as (select m.did, m.joined_day,
        exists (select 1 from member_day d where d.did = m.did and d.day between m.joined_day + ${KEEP_AFTER} and m.joined_day + ${KEEP_UNTIL}) as kept
      from member m where m.joined_day <= ${TODAY} - ${KEEP_UNTIL}),
      early as (select f.did, f.event from member_feature f join el on el.did = f.did where f.first_day <= el.joined_day + 7
        union all
        select d.did, 'second_day' from member_day d join el on el.did = d.did where d.day between el.joined_day + 1 and el.joined_day + 7 group by d.did),
      ev as (select distinct event from early)
    select ev.event,
      count(*) filter (where x.did is not null)::int as did, count(*) filter (where x.did is not null and el.kept)::int as did_kept,
      count(*) filter (where x.did is null)::int as not_did, count(*) filter (where x.did is null and el.kept)::int as not_kept
    from ev cross join el left join early x on x.did = el.did and x.event = ev.event group by 1`);
  const [ahaAll = {}] = await run(sql`
    select count(*)::int as eligible, count(*) filter (where exists (select 1 from member_day d where d.did = m.did and d.day between m.joined_day + ${KEEP_AFTER} and m.joined_day + ${KEEP_UNTIL}))::int as kept
    from member m where m.joined_day <= ${TODAY} - ${KEEP_UNTIL}`);

  const [spread = {}] = await run(sql`
    with a as (select did, count(*) as days from member_day where day > ${TODAY} - 28 group by did)
    select count(*) filter (where days = 1)::int as d1, count(*) filter (where days between 2 and 4)::int as d2,
      count(*) filter (where days between 5 and 11)::int as d3, count(*) filter (where days between 12 and 19)::int as d4,
      count(*) filter (where days >= 20)::int as d5 from a`);

  const used = await run(sql`
    select to_char(date_trunc(${by}, day::timestamp), 'YYYY-MM-DD') as start, event, detail, sum(count)::int as count
    from usage_count where day >= ${first}::date group by 1, 2, 3`);
  const reach = await run(sql`
    select event, count(*)::int as members, count(*) filter (where last_day >= ${current}::date)::int as recent, count(*) filter (where days >= 2)::int as repeat
    from member_feature group by 1`);
  const at = new Map(periods.map((p, i) => [t(p.start), i]));
  const blank = (): number[] => periods.map(() => 0);
  const features = new Map<string, UsageReport['features'][number]>();
  const featureOf = (event: string) => {
    const found = features.get(event) ?? { event, members: 0, recent: 0, repeat: 0, counts: blank(), kinds: [] };
    features.set(event, found);
    return found;
  };
  for (const u of used) {
    const i = at.get(t(u.start));
    if (i === undefined) continue;
    const f = featureOf(t(u.event));
    f.counts[i] = (f.counts[i] ?? 0) + n(u.count);
    if (t(u.detail) === '') continue;
    let kind = f.kinds.find((k) => k.detail === t(u.detail));
    if (!kind) f.kinds.push((kind = { detail: t(u.detail), counts: blank() }));
    kind.counts[i] = n(u.count);
  }
  for (const r of reach) Object.assign(featureOf(t(r.event)), { members: n(r.members), recent: n(r.recent), repeat: n(r.repeat) });
  const total = (list: number[]): number => list.reduce((x, y) => x + y, 0);
  for (const f of features.values()) f.kinds = f.kinds.sort((x, y) => total(y.counts) - total(x.counts)).slice(0, 8);

  const sources = await run(sql`
    select coalesce(m.source, 'not known') as source, count(*)::int as joined,
      count(*) filter (where exists (select 1 from entry e where e.did = m.did))::int as activated,
      count(*) filter (where m.active_days >= 2)::int as returned
    from member m group by 1 order by 2 desc, 1 limit 12`);

  const strongest = await run(sql`
    select m.did, a.handle, a.display_name, to_char(m.joined_day, 'YYYY-MM-DD') as joined, m.active_days,
      (select count(*)::int from member_day d where d.did = m.did and d.day > ${TODAY} - 28) as days28,
      (select count(*)::int from entry e where e.did = m.did) as entries,
      (select count(*)::int from entry e where e.did = m.did and e.review is not null and e.review <> '') as reviews,
      (select count(*)::int from list l where l.did = m.did) as lists,
      (select count(*)::int from member_feature f where f.did = m.did) as features
    from member m left join actor a on a.did = m.did
    order by 6 desc, m.active_days desc, 7 desc, m.did limit 20`);

  return {
    by,
    today: t(head.today),
    periods: periods.map((p) => t(p.start)),
    goals: [...MEMBER_GOALS],
    members: {
      now: n(head.members),
      joined: periods.map((p) => n(p.joined)), active: periods.map((p) => n(p.active)),
      returning: periods.map((p) => n(p.returning)), total: periods.map((p) => n(p.total)),
      weeklyPace: n(head.last4) / 4,
    },
    pulse: { day: n(head.day), week: n(head.week), month: n(head.month) },
    now: { entries: n(head.entries), reviews: n(head.reviews), lists: n(head.lists) },
    funnel: [
      { step: 'joined', count: n(steps.joined) }, { step: 'saved1', count: n(steps.saved1) }, { step: 'day2', count: n(steps.day2) },
      { step: 'saved10', count: n(steps.saved10) }, { step: 'week2', count: n(steps.week2) }, { step: 'week4', count: n(steps.week4) },
    ],
    cohorts: { unit, rows: cohorts },
    aha: {
      eligible: n(ahaAll.eligible), kept: n(ahaAll.kept),
      rows: ahaRows.map((r) => ({ event: t(r.event), did: n(r.did), didKept: n(r.did_kept), not: n(r.not_did), notKept: n(r.not_kept) })),
    },
    habit: { days: [n(spread.d1), n(spread.d2), n(spread.d3), n(spread.d4), n(spread.d5)], quiet14: n(head.quiet14), quiet30: n(head.quiet30), oneDay: n(head.one_day) },
    features: [...features.values()].sort((x, y) => x.event.localeCompare(y.event)),
    sources: sources.map((r) => ({ source: t(r.source), joined: n(r.joined), activated: n(r.activated), returned: n(r.returned) })),
    strongest: strongest.map((r) => ({
      did: t(r.did), handle: typeof r.handle === 'string' ? r.handle : null, displayName: typeof r.display_name === 'string' ? r.display_name : null,
      joined: t(r.joined), days28: n(r.days28), activeDays: n(r.active_days), entries: n(r.entries), reviews: n(r.reviews), lists: n(r.lists), features: n(r.features),
    })),
  };
}
