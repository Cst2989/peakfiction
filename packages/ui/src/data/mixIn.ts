import type { Activity, FeedList } from './types';

/** One row of the Home feed: something a person did with a title, or a list a person made. */
export type FeedRow = { kind: 'entry'; a: Activity } | { kind: 'list'; l: FeedList };
export const rowKey = (r: FeedRow): string => (r.kind === 'entry' ? `${r.a.actor.did}-${r.a.title.id}` : `list-${r.l.owner.did}-${r.l.list.rkey}`);

/**
 * Puts lists among the activity by date: each list goes above the first activity older than it.
 * A list older than everything loaded waits for the page it belongs to, or goes last when there are no more pages.
 */
export function mixIn(entries: Activity[], lists: FeedList[], more: boolean): FeedRow[] {
  const waiting = [...lists].sort((a, b) => b.list.updatedAt.localeCompare(a.list.updatedAt));
  const out: FeedRow[] = [];
  for (const a of entries) {
    while (waiting[0] && waiting[0].list.updatedAt > a.entry.updatedAt) out.push({ kind: 'list', l: waiting.shift() as FeedList });
    out.push({ kind: 'entry', a });
  }
  if (!more) for (const l of waiting) out.push({ kind: 'list', l });
  return out;
}
