'use client';
import { BackButton } from '../../components/BackButton/BackButton';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { ErrorPanel } from '../../components/ErrorPanel/ErrorPanel';
import { Page } from '../../components/Page/Page';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useAppData, useLoad } from '../../data/AppData';
import { profileHref } from '../../data/format';
import type { UsageReport, UsageSpan } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './AdminScreen.styles';

const SPANS: ReadonlyArray<{ key: UsageSpan; label: string; one: string }> = [
  { key: 'week', label: 'Week', one: 'week' },
  { key: 'month', label: 'Month', one: 'month' },
  { key: 'quarter', label: 'Quarter', one: 'quarter' },
];

// Each thing we count: what it is called in a table, and how it reads as something a new member did.
const FEATURES: ReadonlyArray<{ event: string; name: string; did: string }> = [
  { event: 'sign_in', name: 'Sign-ins', did: 'Signed in again' },
  { event: 'entry_save', name: 'Entries saved', did: 'Saved an entry' },
  { event: 'entry_remove', name: 'Entries removed', did: 'Removed an entry' },
  { event: 'review', name: 'Saves with a review', did: 'Wrote a review' },
  { event: 'search', name: 'Searches', did: 'Searched' },
  { event: 'feed', name: 'Feed opened', did: 'Opened the feed' },
  { event: 'grid_pick', name: '3x3 picks', did: 'Got a 3x3 pick' },
  { event: 'picks', name: 'Discover: picks for you', did: 'Opened picks in Discover' },
  { event: 'browse', name: 'Discover: tag and creator pages', did: 'Opened a tag or creator page' },
  { event: 'list_create', name: 'Lists made', did: 'Made a list' },
  { event: 'list_add', name: 'Titles added to a list', did: 'Added a title to a list' },
  { event: 'list_change', name: 'Lists edited', did: 'Edited a list' },
  { event: 'list_remove', name: 'Lists deleted', did: 'Deleted a list' },
  { event: 'list_suggest', name: 'List suggestions shown', did: 'Saw list suggestions' },
  { event: 'share', name: 'Shares', did: 'Shared a page' },
  { event: 'import', name: 'Imports started', did: 'Imported a list' },
  { event: 'import_saved', name: 'Entries imported', did: 'Had entries imported' },
  { event: 'goal_set', name: 'Yearly goals set', did: 'Set a yearly goal' },
  { event: 'agent_call', name: 'AI agent requests', did: 'Used an AI agent' },
  { event: 'second_day', name: 'Second day', did: 'Came back on another day' },
];
const FUNNEL: Record<string, string> = {
  joined: 'Signed in',
  saved1: 'Saved a first entry',
  day2: 'Came back on another day',
  saved10: 'Saved 10 entries',
  week2: 'Active in 2 different weeks',
  week4: 'Active in 4 different weeks',
};
const HABIT = ['1 day', '2 to 4 days', '5 to 11 days', '12 to 19 days', '20 days or more'];
/** Below this many people a percentage is noise, and is shown as such. */
const ENOUGH = 20;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (day: string): [number, number, number] => {
  const [y = '0', m = '1', d = '1'] = day.split('-');
  return [Number(y), Number(m) - 1, Number(d)];
};
/** "22 Dec", "Dec 2026" or "Q4 2026", from the first day of the period. */
function periodName(start: string, by: UsageSpan): string {
  const [year, m, day] = parts(start);
  if (by === 'week') return `${day} ${MONTHS[m] ?? ''}`;
  if (by === 'month') return `${MONTHS[m] ?? ''} ${year}`;
  return `Q${Math.floor(m / 3) + 1} ${year}`;
}
const dayName = (day: string): string => {
  const [year, m, d] = parts(day);
  return `${d} ${MONTHS[m] ?? ''} ${year}`;
};
const daysBetween = (from: string, to: string): number => {
  const [fy, fm, fd] = parts(from);
  const [ty, tm, td] = parts(to);
  return Math.round((Date.UTC(ty, tm, td) - Date.UTC(fy, fm, fd)) / 86_400_000);
};
const written = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const last = (list: number[], back = 0): number => list[list.length - 1 - back] ?? 0;
const share = (part: number, whole: number): number => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const pct = (part: number, whole: number): string => (whole > 0 ? `${share(part, whole)}%` : '');
/** "up 12% on last week", for a number beside the one before it. */
function change(now: number, before: number, one: string): string {
  if (before === 0) return now === 0 ? `None last ${one} either` : `None last ${one}`;
  const moved = Math.round(((now - before) / before) * 100);
  return moved === 0 ? `Same as last ${one}` : `${moved > 0 ? 'Up' : 'Down'} ${Math.abs(moved)}% on last ${one}`;
}

const useAdminStyles = (cols: 'three' | 'four' | 'seven') => useStyles(styles, { cols });
type S = ReturnType<typeof useAdminStyles>;
type Tone = 'strong' | 'plain' | 'faint' | 'good' | 'bad';
type Cell = { text: string; tone?: Tone };

/** One table: a name column, then number columns of equal width. */
function Table({ s, head, rows, testID }: { s: S; head: [string, ...string[]]; rows: Array<{ key: string; name: ReactNode; cells: Cell[] }>; testID?: string }) {
  return (
    <Box style={s.table} testID={testID}>
      <Box style={s.headRow}>
        <Text style={s.colName}>{head[0]}</Text>
        {head.slice(1).map((h) => <Text key={h} style={s.col}>{h}</Text>)}
      </Box>
      {rows.map((r) => (
        <Box key={r.key} style={s.row}>
          {r.name}
          {r.cells.map((c, i) => <Text key={i} style={s[c.tone ?? 'plain']}>{c.text}</Text>)}
        </Box>
      ))}
    </Box>
  );
}
/** A row's name, with an optional bar or line under it. */
function Name({ s, children, note, bar }: { s: S; children: string; note?: string; bar?: { value: number; max: number } }) {
  return (
    <Box style={s.name}>
      <Text style={s.nameText}>{children}</Text>
      {note ? <Text style={s.nameNote}>{note}</Text> : null}
      {bar ? <ProgressBar value={bar.value} max={bar.max} label={`${children}: ${bar.value} of ${bar.max}`} /> : null}
    </Box>
  );
}

/** How far along the nearest goal is, and whether the current pace gets there. */
function Goal({ report }: { report: UsageReport }) {
  const s = useAdminStyles('three');
  const open = report.goals.filter((g) => g.by >= report.today);
  const [next, ...later] = open.length > 0 ? open : report.goals.slice(-1);
  if (!next) return null;
  const { now, weeklyPace } = report.members;
  const weeks = Math.max(daysBetween(report.today, next.by), 0) / 7;
  const needed = weeks > 0 ? Math.max(next.target - now, 0) / weeks : 0;
  const landing = now + weeklyPace * weeks;
  const reached = now >= next.target;
  const verdict = reached ? 'Goal reached.' : weeks === 0 ? 'The date has passed.' : landing >= next.target
    ? `On pace: about ${written(landing)} by ${dayName(next.by)}.`
    : `Behind: this pace reaches about ${written(landing)} by ${dayName(next.by)}, short by ${written(next.target - landing)}.`;
  return (
    <Box as="section" style={s.goal} testID="admin-goal">
      <Box style={s.goalHead}>
        <Text as="h2" style={s.goalNumber}>{written(now)} of {written(next.target)} members</Text>
        <Text style={s.goalLabel}>{next.label}. {verdict}</Text>
      </Box>
      <ProgressBar value={now} max={next.target} label={`${written(now)} of ${written(next.target)} members`} />
      <Box as="ul" style={s.goalFacts}>
        <Box as="li" style={s.goalFact}><Text style={s.factNumber}>{written(weeklyPace)} a week</Text><Text style={s.factLabel}>Joining now, averaged over the last 4 whole weeks</Text></Box>
        <Box as="li" style={s.goalFact}><Text style={s.factNumber}>{written(Math.ceil(needed))} a week</Text><Text style={s.factLabel}>Needed from today to reach the goal</Text></Box>
        <Box as="li" style={s.goalFact}><Text style={s.factNumber}>{written(Math.max(next.target - now, 0))}</Text><Text style={s.factLabel}>Members still to find, in {written(weeks)} weeks</Text></Box>
      </Box>
      {later.map((g) => (
        <Box key={g.by} style={s.later}>
          <Text style={s.factLabel}>After that: {written(g.target)} members by {dayName(g.by)}. That needs {written(Math.ceil(Math.max(g.target - now, 0) / Math.max(daysBetween(report.today, g.by) / 7, 1)))} a week from today.</Text>
          <ProgressBar value={now} max={g.target} label={`${written(now)} of ${written(g.target)} members`} />
        </Box>
      ))}
    </Box>
  );
}

function Report({ report }: { report: UsageReport }) {
  const s3 = useAdminStyles('three');
  const s4 = useAdminStyles('four');
  const s7 = useAdminStyles('seven');
  const s = s3;
  const span = SPANS.find((x) => x.key === report.by) ?? SPANS[0]!;
  const { members, pulse, habit } = report;
  const nameOf = (event: string) => FEATURES.find((f) => f.event === event);
  const newest = report.periods.map((_, i) => report.periods.length - 1 - i);
  const mostJoined = Math.max(...members.joined, 1);

  // The step that loses the largest share of the people who reached the one before it.
  const steps = report.funnel.map((f, i) => ({ ...f, before: report.funnel[i - 1]?.count ?? f.count }));
  const worst = steps.slice(1).filter((x) => x.before >= ENOUGH).sort((a, b) => share(a.count, a.before) - share(b.count, b.before))[0];

  // What new members did in their first week, by how much more often those who did it stayed.
  const aha = report.aha.rows
    .map((r) => ({ ...r, lift: share(r.didKept, r.did) - share(r.notKept, r.not), sure: r.did >= ENOUGH && r.not >= ENOUGH }))
    .sort((a, b) => Number(b.sure) - Number(a.sure) || b.lift - a.lift);
  const signal = aha.find((r) => r.sure && r.lift > 0);

  const activeMonth = sum(habit.days);
  const core = (habit.days[3] ?? 0) + (habit.days[4] ?? 0);
  const used = report.features.filter((f) => f.event !== 'second_day' && (sum(f.counts) > 0 || f.members > 0)).sort((a, b) => b.members - a.members || sum(b.counts) - sum(a.counts));

  return (
    <Box style={s.sections}>
      <Goal report={report} />

      <Section title="Pulse">
        <Box as="ul" style={s.tiles} testID="admin-pulse">
          {([
            ['Joined', last(members.joined), `This ${span.one}. ${change(last(members.joined), last(members.joined, 1), span.one)}.`],
            ['Active', last(members.active), `This ${span.one}. ${change(last(members.active), last(members.active, 1), span.one)}.`],
            ['Here today', pulse.day, `${written(pulse.week)} in the last 7 days, ${written(pulse.month)} in the last 28.`],
            ['Daily habit', `${share(pulse.day, pulse.month)}%`, 'Of the members seen in 28 days, the share here today.'],
          ] as const).map(([label, value, note]) => (
            <Box as="li" key={label} style={s.tile}>
              <Text style={s.tileNumber}>{typeof value === 'number' ? written(value) : value}</Text>
              <Text style={s.tileLabel}>{label}</Text>
              <Text style={s.tileNote}>{note}</Text>
            </Box>
          ))}
        </Box>
        <Text as="p" style={s.note}>A member is an account that has signed in. Active means they opened the app that day. The index holds {written(report.now.entries)} entries, {written(report.now.reviews)} reviews and {written(report.now.lists)} lists.</Text>
      </Section>

      <Section title={`Growth by ${span.one}`}>
        <Table s={s4} testID="admin-growth" head={[`${span.label} starting`, 'Joined', 'Active', 'Returning', 'Total']}
          rows={newest.map((i) => ({
            key: report.periods[i] ?? String(i),
            name: <Name s={s4} bar={{ value: members.joined[i] ?? 0, max: mostJoined }}>{periodName(report.periods[i] ?? '', report.by)}</Name>,
            cells: [{ text: written(members.joined[i] ?? 0), tone: 'strong' }, { text: written(members.active[i] ?? 0), tone: 'strong' }, { text: written(members.returning[i] ?? 0) }, { text: written(members.total[i] ?? 0), tone: 'faint' }],
          }))} />
        <Text as="p" style={s.note}>Returning members were active in that {span.one} and had joined before it. The bar is how many joined.</Text>
      </Section>

      <Section title="Where people drop off">
        {worst ? <Text as="p" style={s.finding} testID="admin-drop">The biggest drop is at "{FUNNEL[worst.step] ?? worst.step}": {100 - share(worst.count, worst.before)}% of the people who got that far do not get past it.</Text> : null}
        <Table s={s3} testID="admin-funnel" head={['Step, every member so far', 'Members', 'Of all', 'Of step before']}
          rows={steps.map((f, i) => ({
            key: f.step,
            name: <Name s={s3} bar={{ value: f.count, max: steps[0]?.count ?? 0 }}>{FUNNEL[f.step] ?? f.step}</Name>,
            cells: [{ text: written(f.count), tone: 'strong' }, { text: pct(f.count, steps[0]?.count ?? 0) }, { text: i === 0 ? '' : pct(f.count, f.before), tone: worst && worst.step === f.step ? 'bad' : 'plain' }],
          }))} />
        <Text as="p" style={s.note}>Each step counts members who did it and every step above it. Visits are only known from the day this page was added, so every step after the first entry starts from zero.</Text>
      </Section>

      <Section title="Who stays">
        <Table s={s7} testID="admin-cohorts" head={['Joined', 'Size', ...[1, 2, 3, 4, 5, 6].map((k) => `+${k}`)]}
          rows={[...report.cohorts.rows].reverse().map((c) => ({
            key: c.start,
            name: <Name s={s7}>{periodName(c.start, report.cohorts.unit)}</Name>,
            cells: [{ text: written(c.size), tone: 'strong' as Tone }, ...c.kept.map((k): Cell => (k === null ? { text: '' } : { text: pct(k, c.size), tone: share(k, c.size) >= 40 ? 'good' : share(k, c.size) >= 20 ? 'strong' : 'faint' }))],
          }))} />
        <Text as="p" style={s.note}>Of the members who joined in a {report.cohorts.unit}, the share active again 1 to 6 {report.cohorts.unit}s later. A blank means that time has not come yet; the newest number in each row is still filling up.</Text>
      </Section>

      <Section title="Aha moments">
        {signal ? <Text as="p" style={s.finding} testID="admin-signal">Strongest signal: members who "{(nameOf(signal.event)?.did ?? signal.event).toLowerCase()}" in their first week stayed {signal.lift} points more often.</Text> : null}
        {report.aha.eligible === 0 ? <Text as="p" style={s.note} testID="admin-aha-early">Nothing to compare yet. This needs members who joined at least 6 weeks ago, with their visits recorded.</Text> : (
          <Table s={s3} testID="admin-aha" head={['In their first week', 'Stayed, if they did', 'Stayed, if not', 'Difference']}
            rows={aha.map((r) => ({
              key: r.event,
              name: <Name s={s3} note={r.sure ? undefined : `Too few people to trust: ${written(r.did)} did, ${written(r.not)} did not`}>{nameOf(r.event)?.did ?? r.event}</Name>,
              cells: [{ text: `${pct(r.didKept, r.did)} of ${written(r.did)}`, tone: 'strong' }, { text: `${pct(r.notKept, r.not)} of ${written(r.not)}` }, { text: `${r.lift > 0 ? '+' : ''}${r.lift} pts`, tone: !r.sure ? 'faint' : r.lift > 0 ? 'good' : 'bad' }],
            }))} />
        )}
        <Text as="p" style={s.note}>Of the {written(report.aha.eligible)} members who joined at least 6 weeks ago, {pct(report.aha.kept, report.aha.eligible) || '0%'} were active again 3 to 6 weeks in. A big difference shows what goes with staying. It does not prove the feature caused it: people who were going to stay anyway also do more.</Text>
      </Section>

      <Section title="Habit, last 28 days">
        <Table s={s3} testID="admin-habit" head={['Days they opened the app', 'Members', 'Of active']}
          rows={HABIT.map((label, i) => ({
            key: label,
            name: <Name s={s3} bar={{ value: habit.days[i] ?? 0, max: activeMonth }}>{label}</Name>,
            cells: [{ text: written(habit.days[i] ?? 0), tone: 'strong' }, { text: pct(habit.days[i] ?? 0, activeMonth) }],
          }))} />
        <Box as="ul" style={s.tiles}>
          <Box as="li" style={s.tile}><Text style={s.tileNumber}>{written(core)}</Text><Text style={s.tileLabel}>Core members</Text><Text style={s.tileNote}>Here on 12 or more of the last 28 days. The people a paid plan would be for.</Text></Box>
          <Box as="li" style={s.tile}><Text style={s.tileNumber}>{written(habit.oneDay)}</Text><Text style={s.tileLabel}>Came once</Text><Text style={s.tileNote}>Joined over a week ago and never opened the app again.</Text></Box>
          <Box as="li" style={s.tile}><Text style={s.tileNumber}>{written(habit.quiet14)}</Text><Text style={s.tileLabel}>Going quiet</Text><Text style={s.tileNote}>Last seen 2 to 4 weeks ago. Still worth winning back.</Text></Box>
          <Box as="li" style={s.tile}><Text style={s.tileNumber}>{written(habit.quiet30)}</Text><Text style={s.tileLabel}>Gone</Text><Text style={s.tileNote}>Not seen for more than 4 weeks.</Text></Box>
        </Box>
      </Section>

      <Section title="Feature use">
        {used.length === 0 ? <Text as="p" style={s.note} testID="admin-nothing">Nothing counted yet. Counting began when this page was added.</Text> : (
          <Table s={s4} testID="admin-features" head={['Feature', 'Members', 'Use it again', `This ${span.one}`, `Last ${span.one}`]}
            rows={used.flatMap((f) => [
              {
                key: f.event,
                name: <Name s={s4}>{nameOf(f.event)?.name ?? f.event}</Name>,
                cells: [{ text: f.members > 0 ? `${written(f.members)} (${pct(f.members, members.now)})` : '', tone: 'strong' as Tone }, { text: pct(f.repeat, f.members) }, { text: written(last(f.counts)), tone: 'strong' as Tone }, { text: written(last(f.counts, 1)) }],
              },
              ...f.kinds.map((k) => ({
                key: `${f.event}:${k.detail}`,
                name: <Text style={s4.kind}>{k.detail}</Text>,
                cells: [{ text: '' }, { text: '' }, { text: written(last(k.counts)) }, { text: written(last(k.counts, 1)), tone: 'faint' as Tone }],
              })),
            ])} />
        )}
        <Text as="p" style={s.note}>Members is how many have ever used it, and their share of all members. Use it again is the share who used it on two or more days: a feature many try and few repeat is not working yet.</Text>
      </Section>

      <Section title="Where members come from">
        <Table s={s3} testID="admin-sources" head={['Source', 'Joined', 'Saved an entry', 'Came back']}
          rows={report.sources.map((r) => ({
            key: r.source,
            name: <Name s={s3}>{r.source}</Name>,
            cells: [{ text: written(r.joined), tone: 'strong' }, { text: pct(r.activated, r.joined) }, { text: pct(r.returned, r.joined), tone: r.joined >= ENOUGH && share(r.returned, r.joined) >= 40 ? 'good' : 'plain' }],
          }))} />
        <Text as="p" style={s.note}>The source is the site that linked here, or the word after ?ref= in a link you shared. Put ?ref=reddit on a link you post and it shows up here as "reddit", with how many of those people stayed.</Text>
      </Section>

      <Section title="Strongest members">
        <Table s={s4} testID="admin-strongest" head={['Member', 'Days of 28', 'Entries', 'Reviews', 'Features']}
          rows={report.strongest.map((m) => ({
            key: m.did,
            name: (
              <Box style={s4.name}>
                <Pressable href={profileHref(m)}><Text style={s4.nameText} numberOfLines={1}>{m.displayName ?? m.handle ?? 'No name'}</Text></Pressable>
                <Text style={s4.nameNote} numberOfLines={1}>{m.handle ? `${m.handle} · ` : ''}joined {dayName(m.joined)}</Text>
              </Box>
            ),
            cells: [{ text: written(m.days28), tone: 'strong' }, { text: written(m.entries) }, { text: written(m.reviews) }, { text: written(m.features) }],
          }))} />
        <Text as="p" style={s.note}>The 20 members who opened the app on the most days in the last 28. Features is how many different ones they have used. Everything else on this page is a total; this is the only list of people.</Text>
      </Section>
    </Box>
  );
}

function AdminPage({ topInset }: { topInset?: number }) {
  const s = useAdminStyles('three');
  const { client, admin, viewer } = useAppData();
  const [by, setBy] = useState<UsageSpan>('week');
  const loaded = useLoad(() => (admin ? client.usage(by) : Promise.resolve(null)), [by, admin], `usage:${by}:${admin ? 1 : 0}`);
  // Anyone else sees what a missing page shows. The server refuses them as well.
  if (viewer !== undefined && !admin) return <Page testID="screen-admin" topInset={topInset}><ErrorPanel kind="missing" title="This page does not exist" message="Check the address, or go back to Home." testID="admin-missing" /></Page>;
  return (
    <Page testID="screen-admin" topInset={topInset}>
      <BackButton to="/more" />
      <Box style={s.head}>
        <Text as="h1" style={s.title}>Admin</Text>
        <Text as="p" style={s.lead}>Are we growing, do people stay, and what makes them stay. Only you can open this page.</Text>
        <ChoiceGroup testID="admin-span">
          {SPANS.map((x) => <Choice key={x.key} selected={by === x.key} onPress={() => setBy(x.key)} testID={`admin-by-${x.key}`}>{x.label}</Choice>)}
        </ChoiceGroup>
      </Box>
      {loaded.state === 'loading' || (loaded.state === 'done' && loaded.data === null) ? <Skeleton kind="rows" count={6} label="Loading the numbers" /> : null}
      {loaded.state === 'error' ? <ErrorPanel message={loaded.message} onRetry={loaded.reload} /> : null}
      {loaded.state === 'done' && loaded.data ? <Report report={loaded.data} /> : null}
    </Page>
  );
}

export const AdminScreen = signedInOnly(AdminPage);
