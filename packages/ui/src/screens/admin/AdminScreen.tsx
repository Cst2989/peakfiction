'use client';
import { useState } from 'react';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { ErrorPanel } from '../../components/ErrorPanel/ErrorPanel';
import { Page } from '../../components/Page/Page';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useAppData, useLoad } from '../../data/AppData';
import type { UsageReport, UsageSpan } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './AdminScreen.styles';

const SPANS: ReadonlyArray<{ key: UsageSpan; label: string; one: string; many: string }> = [
  { key: 'week', label: 'Week', one: 'week', many: 'weeks' },
  { key: 'month', label: 'Month', one: 'month', many: 'months' },
  { key: 'quarter', label: 'Quarter', one: 'quarter', many: 'quarters' },
];

// Each thing we count, in the order it is shown, with the words for it.
const FEATURES: ReadonlyArray<{ event: string; name: string }> = [
  { event: 'sign_in', name: 'Sign-ins' },
  { event: 'entry_save', name: 'Entries saved' },
  { event: 'entry_remove', name: 'Entries removed' },
  { event: 'review', name: 'Saves with a review' },
  { event: 'search', name: 'Searches' },
  { event: 'feed', name: 'Feed opened' },
  { event: 'grid_pick', name: '3x3 picks' },
  { event: 'picks', name: 'Discover: picks for you' },
  { event: 'browse', name: 'Discover: tag and creator pages' },
  { event: 'list_create', name: 'Lists made' },
  { event: 'list_add', name: 'Titles added to a list' },
  { event: 'list_change', name: 'Lists edited' },
  { event: 'list_remove', name: 'Lists deleted' },
  { event: 'list_suggest', name: 'List suggestions shown' },
  { event: 'share', name: 'Shares' },
  { event: 'import', name: 'Imports started' },
  { event: 'import_saved', name: 'Entries imported' },
  { event: 'goal_set', name: 'Yearly goals set' },
  { event: 'agent_call', name: 'AI agent requests' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "22 Dec", "Dec 2026" or "Q4 2026", from the first day of the period. */
function periodName(start: string, by: UsageSpan): string {
  const [year = '', month = '1', day = '1'] = start.split('-');
  const m = Number(month) - 1;
  if (by === 'week') return `${Number(day)} ${MONTHS[m] ?? ''}`;
  if (by === 'month') return `${MONTHS[m] ?? ''} ${year}`;
  return `Q${Math.floor(m / 3) + 1} ${year}`;
}
const written = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const last = (list: number[], back = 0): number => list[list.length - 1 - back] ?? 0;

function Report({ report }: { report: UsageReport }) {
  const s = useStyles(styles);
  const span = SPANS.find((x) => x.key === report.by) ?? SPANS[0]!;
  const shown = report.periods.length;
  const cols = [`This ${span.one}`, `Last ${span.one}`, `${shown} ${span.many}`];
  const used = FEATURES.map((f) => ({ ...f, rows: report.features.filter((r) => r.event === f.event) })).filter((f) => f.rows.length > 0);
  const unused = FEATURES.filter((f) => !report.features.some((r) => r.event === f.event)).map((f) => f.name);
  return (
    <Box style={s.sections}>
      <Section title="Right now">
        <Box as="ul" style={s.tiles} testID="admin-now">
          {([['People', report.now.people], ['Signed in', report.now.signedIn], ['Entries', report.now.entries], ['Reviews', report.now.reviews], ['Lists', report.now.lists]] as const).map(([label, n]) => (
            <Box as="li" key={label} style={s.tile}>
              <Text style={s.tileNumber}>{written(n)}</Text>
              <Text style={s.tileLabel}>{label}</Text>
            </Box>
          ))}
        </Box>
        <Text as="p" style={s.note}>People are accounts that have signed in or saved an entry. Signed in counts accounts with a session that has not ended.</Text>
      </Section>

      <Section title={`People by ${span.one}`}>
        <Box style={s.table} testID="admin-people">
          <Box style={s.headRow}>
            <Text style={s.colName}>{span.label} starting</Text>
            <Text style={s.col}>Joined</Text>
            <Text style={s.col}>Active</Text>
            <Text style={s.col}>Total</Text>
          </Box>
          {report.periods.map((_, i) => report.periods.length - 1 - i).map((i) => (
            <Box key={report.periods[i]} style={s.row}>
              <Text style={s.name}>{periodName(report.periods[i] ?? '', report.by)}</Text>
              <Text style={s.number}>{written(report.people.joined[i] ?? 0)}</Text>
              <Text style={s.number}>{written(report.people.active[i] ?? 0)}</Text>
              <Text style={s.quiet}>{written(report.people.total[i] ?? 0)}</Text>
            </Box>
          ))}
        </Box>
        <Text as="p" style={s.note}>Active means they changed at least one entry in that {span.one}.</Text>
      </Section>

      <Section title="Feature use">
        {used.length === 0 ? <Text as="p" style={s.note} testID="admin-nothing">Nothing counted yet. Counting began when this page was added, so earlier use is not here.</Text> : (
          <Box style={s.table} testID="admin-features">
            <Box style={s.headRow}>
              <Text style={s.colName}>Feature</Text>
              {cols.map((c) => <Text key={c} style={s.col}>{c}</Text>)}
            </Box>
            {used.map((f) => {
              const all = f.rows.reduce<number[]>((acc, r) => r.counts.map((n, i) => n + (acc[i] ?? 0)), []);
              const kinds = f.rows.filter((r) => r.detail !== '').sort((a, b) => sum(b.counts) - sum(a.counts));
              return (
                <Box key={f.event} testID={`admin-${f.event}`}>
                  <Box style={s.row}>
                    <Text style={s.name}>{f.name}</Text>
                    <Text style={s.number}>{written(last(all))}</Text>
                    <Text style={s.quiet}>{written(last(all, 1))}</Text>
                    <Text style={s.quiet}>{written(sum(all))}</Text>
                  </Box>
                  {kinds.map((r) => (
                    <Box key={r.detail} style={s.row}>
                      <Text style={s.kind}>{r.detail}</Text>
                      <Text style={s.quiet}>{written(last(r.counts))}</Text>
                      <Text style={s.quiet}>{written(last(r.counts, 1))}</Text>
                      <Text style={s.quiet}>{written(sum(r.counts))}</Text>
                    </Box>
                  ))}
                </Box>
              );
            })}
          </Box>
        )}
        {unused.length > 0 && used.length > 0 ? <Text as="p" style={s.note}>Not used in this time: {unused.join(', ')}.</Text> : null}
        <Text as="p" style={s.note}>These are plain totals per day. No account is stored with them, so they show what is used and never who used it.</Text>
      </Section>
    </Box>
  );
}

function AdminPage({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { client, admin, viewer } = useAppData();
  const [by, setBy] = useState<UsageSpan>('week');
  const loaded = useLoad(() => (admin ? client.usage(by) : Promise.resolve(null)), [by, admin], `usage:${by}:${admin ? 1 : 0}`);
  // Anyone else sees what a missing page shows. The server refuses them as well.
  if (viewer !== undefined && !admin) return <Page testID="screen-admin" topInset={topInset}><ErrorPanel kind="missing" title="This page does not exist" message="Check the address, or go back to Home." testID="admin-missing" /></Page>;
  return (
    <Page testID="screen-admin" topInset={topInset}>
      <Box style={s.head}>
        <Text as="h1" style={s.title}>Admin</Text>
        <Text as="p" style={s.lead}>How many people use Peak Fiction and what they use. Only you can open this page.</Text>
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
