import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FEED_WEIGHTS, byPlace, cursorOf, feedRank, mergeFeeds, readFeedCursor } from './feed-rank';
import type { Placed } from './feed-rank';

const HOUR = 3_600_000;
const now = new Date('2026-12-24T12:00:00Z');
const at = (iso: string) => new Date(iso);
const base = { status: 'inProgress' as const, progress: 5, score: null, review: null, updatedAt: now };

test('a review outranks a score, a score outranks a finish, and plans rank lowest', () => {
  const progress = feedRank(base, now);
  const review = feedRank({ ...base, review: 'Great.' }, now);
  const score = feedRank({ ...base, score: 9 }, now);
  const finished = feedRank({ ...base, status: 'completed' }, now);
  const planned = feedRank({ ...base, status: 'planned', progress: 0 }, now);
  assert.equal(progress, now.getTime());
  assert.equal(review - progress, FEED_WEIGHTS.review * HOUR);
  assert.ok(review > score && score > finished && finished > progress && progress > planned);
  assert.equal(feedRank({ ...base, review: '   ' }, now), progress, 'a blank review is no review');
});

test('everything sinks with time, and a date in the future gets no advantage', () => {
  const oldReview = feedRank({ ...base, review: 'Great.', updatedAt: at('2026-12-23T12:00:00Z') }, now);
  assert.ok(feedRank(base, now) > oldReview, 'plain progress now beats a review from a day ago');
  assert.equal(feedRank({ ...base, updatedAt: at('2031-01-01T00:00:00Z') }, now), feedRank(base, now));
});

test('a cursor survives a round trip and junk is refused', () => {
  const place = { rank: 1798109213507, did: 'did:plc:abc', rkey: 'mb-342' };
  assert.deepEqual(readFeedCursor(cursorOf(place)), place);
  assert.equal(readFeedCursor('2026-12-24T12:00:00.000Z|did:plc:abc|mb-342'), null);
  assert.equal(readFeedCursor('1|a|b|c'), null);
  assert.equal(readFeedCursor('abc|a|b'), null);
  assert.equal(readFeedCursor(''), null);
});

const p = (rank: number, did: string): Placed<string> => ({ rank, did, rkey: `k${rank}`, item: `${did}@${rank}` });
const names = (items: Array<Placed<string>>) => items.map((i) => i.item);

test('followed people are merged in by their boosted rank, without their plain copy', () => {
  const everyone = [p(100, 'stranger'), p(90, 'friend'), p(80, 'stranger')];
  const followed = [p(190, 'friend')];
  const page = mergeFeeds(everyone, followed, { limit: 10, everyoneMore: false, followedMore: false, isFollowed: (d) => d === 'friend' });
  assert.deepEqual(names(page.items), ['friend@190', 'stranger@100', 'stranger@80']);
  assert.equal(page.next, null);
});

test('nothing is shown below the point a stream with more to give has reached', () => {
  // Everyone was read down to 70 and has more; a followed item at 50 must wait, or an unseen 60 would be skipped.
  const everyone = [p(100, 'a'), p(90, 'b'), p(70, 'c')];
  const followed = [p(95, 'friend'), p(50, 'friend')];
  const first = mergeFeeds(everyone, followed, { limit: 10, everyoneMore: true, followedMore: false, isFollowed: (d) => d === 'friend' });
  assert.deepEqual(names(first.items), ['a@100', 'friend@95', 'b@90', 'c@70']);
  assert.deepEqual(readFeedCursor(first.next), { rank: 70, did: 'c', rkey: 'k70' });
});

test('pages walked to the end show every item once, in order', () => {
  const isFollowed = (d: string) => d === 'friend';
  const everyoneAll = [100, 96, 91, 85, 77, 60, 44, 30, 12].map((r) => p(r, r % 2 ? 'odd' : 'even'));
  const followedAll = [98, 80, 79, 41, 5].map((r) => p(r, 'friend'));
  const limit = 3;
  const seen: string[] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 20; guard++) {
    const c = readFeedCursor(cursor);
    const below = (list: Array<Placed<string>>) => (c ? list.filter((x) => byPlace(x, c) > 0) : list);
    const e = below(everyoneAll);
    const f = below(followedAll);
    const page = mergeFeeds(e.slice(0, limit + 1), f.slice(0, limit + 1), { limit, everyoneMore: e.length > limit, followedMore: f.length > limit, isFollowed });
    seen.push(...names(page.items));
    cursor = page.next;
    if (!cursor) break;
  }
  const want = names([...everyoneAll, ...followedAll].sort(byPlace));
  assert.deepEqual(seen, want);
});
