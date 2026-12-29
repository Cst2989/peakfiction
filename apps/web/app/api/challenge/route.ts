import { getGoalOf, isChallengeYear, listChallengers, parseGoalInput, setGoal } from '@peakfiction/server';
import { HttpError, bodyOf, cached, db, forget, handle, json, repoSession, requireReader, requireViewer, wantsFresh, track } from '../../../lib/server';

export const dynamic = 'force-dynamic';

const yearOf = (request: Request): number => {
  const raw = new URL(request.url).searchParams.get('year');
  const year = raw ? Number(raw) : new Date().getUTCFullYear();
  if (!isChallengeYear(year)) throw new HttpError(400, 'No such year');
  return year;
};

/** GET [?year=] → { year, mine, people, joined }: the yearly challenge. `mine` is null with no goal set. Only for someone signed in: it names who joined. */
export function GET(request: Request): Promise<Response> {
  return handle(async () => {
    const year = yearOf(request);
    const did = await requireReader(request);
    const fresh = await wantsFresh(request);
    const [everyone, mine] = await Promise.all([
      cached(`challenge:${year}`, 60, () => listChallengers(db(), year), { skipRead: fresh }),
      getGoalOf(db(), did, year),
    ]);
    return json({ year, mine, ...everyone });
  });
}

/** PUT [?year=] { anime, manga } → the same as GET. A number of 0 or null means no goal for that side; both empty removes the goal. */
export function PUT(request: Request): Promise<Response> {
  return handle(async () => {
    const did = await requireViewer(request);
    await track('goal_set', '', 1, did);
    const year = yearOf(request);
    await setGoal(db(), await repoSession(did), year, parseGoalInput(await bodyOf(request)));
    forget(`challenge:${year}`, 'person:');
    const everyone = await cached(`challenge:${year}`, 60, () => listChallengers(db(), year), { skipRead: true });
    return json({ year, mine: await getGoalOf(db(), did, year), ...everyone });
  });
}
