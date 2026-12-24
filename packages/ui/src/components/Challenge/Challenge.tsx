'use client';
import { useState } from 'react';
import { Avatar } from '../Avatar/Avatar';
import { Button } from '../Button/Button';
import { Field } from '../Field/Field';
import { Section } from '../Section/Section';
import { ProgressBar } from '../ProgressBar/ProgressBar';
import { ShareBar } from '../ShareBar/ShareBar';
import { Skeleton } from '../Skeleton/Skeleton';
import { useAppData, useLoad } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { paceNote, profileHref } from '../../data/format';
import type { Challenge as ChallengeData, Tally } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { meterStyles, styles } from './Challenge.styles';

/** One side of a challenge: finished so far, the goal, a bar. Draws nothing when there is no goal for it. */
export function ChallengeMeter({ what, tally, year, small, testID }: { what: 'anime' | 'manga'; tally: Tally; year: number; small?: boolean; testID?: string }) {
  const reached = tally.goal !== null && tally.done >= tally.goal;
  const s = useStyles(meterStyles, { small: Boolean(small), reached });
  if (tally.goal === null) return null;
  const verb = what === 'anime' ? 'watched' : 'read';
  return (
    <Box style={s.root} testID={testID}>
      <Box style={s.line}>
        <Text style={s.done}>{String(tally.done)}</Text>
        <Text style={s.of}>{`of ${tally.goal} ${what} ${verb}`}</Text>
        {small ? null : <Text style={s.note}>{paceNote(tally, year, new Date())}</Text>}
      </Box>
      <ProgressBar value={tally.done} max={tally.goal} label={`${tally.done} of ${tally.goal} ${what} ${verb} in ${year}`} />
    </Box>
  );
}

const numberOf = (text: string): number => (/^\d{1,4}$/.test(text.trim()) ? Number(text.trim()) : 0);

function GoalForm({ year, current, onSaved, onCancel }: { year: number; current: ChallengeData['mine']; onSaved: (next: ChallengeData) => void; onCancel?: () => void }) {
  const s = useStyles(styles);
  const { client, libraryChanged } = useAppData();
  const [anime, setAnime] = useState(current?.anime.goal ? String(current.anime.goal) : '');
  const [manga, setManga] = useState(current?.manga.goal ? String(current.manga.goal) : '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const save = (goal: { anime: number; manga: number }) => {
    setBusy(true);
    setProblem(null);
    client.setGoal(goal).then(
      (next) => {
        libraryChanged();
        onSaved(next);
      },
      (error: unknown) => setProblem(error instanceof ApiError ? error.message : 'Your goal was not saved. Try again.'),
    ).finally(() => setBusy(false));
  };
  const goal = { anime: numberOf(anime), manga: numberOf(manga) };
  return (
    <Box style={s.form} testID="goal-form">
      <Box style={s.fields}>
        <Box style={s.field}>
          <Text style={s.fieldLabel}>Anime to watch</Text>
          <Field kind="number" value={anime} onChangeText={setAnime} label={`Anime to watch in ${year}`} placeholder="Such as 24" maxLength={4} testID="goal-anime" />
        </Box>
        <Box style={s.field}>
          <Text style={s.fieldLabel}>Manga to read</Text>
          <Field kind="number" value={manga} onChangeText={setManga} label={`Manga to read in ${year}`} placeholder="Such as 12" maxLength={4} testID="goal-manga" />
        </Box>
      </Box>
      <Box style={s.actions}>
        <Button onPress={() => save(goal)} disabled={busy || (goal.anime === 0 && goal.manga === 0)} testID="goal-save">{current ? 'Save goal' : `Start my ${year} challenge`}</Button>
        {onCancel ? <Button variant="ghost" onPress={onCancel} disabled={busy}>Cancel</Button> : null}
        {current ? <Button variant="ghost" onPress={() => save({ anime: 0, manga: 0 })} disabled={busy} testID="goal-leave">Leave the challenge</Button> : null}
      </Box>
      <Text style={s.hint}>Fill in one or both. A title counts when you mark it completed, in the year you finished it. Your goal is public and saved to your own account.</Text>
      {problem ? <Text style={s.error} live="assertive" testID="goal-problem">{problem}</Text> : null}
    </Box>
  );
}

/** The yearly challenge: set a goal for anime, manga or both, watch your progress, and see everyone else's. */
export function Challenge({ narrow = false }: { /** For a rail: stacks what would sit side by side. */ narrow?: boolean }) {
  const s = useStyles(styles, { narrow });
  const { client, viewer, libraryVersion } = useAppData();
  const loaded = useLoad(() => client.challenge(libraryVersion || undefined), [viewer?.did ?? null, libraryVersion], `challenge:${viewer?.did ?? ''}`);
  const [saved, setSaved] = useState<ChallengeData | null>(null);
  const [editing, setEditing] = useState(false);
  const data = saved ?? (loaded.state === 'done' ? loaded.data : null);
  const year = data?.year ?? new Date().getFullYear();
  const others = data ? data.people.filter((p) => p.person.did !== viewer?.did) : [];
  const mine = data?.mine ?? null;
  const shareText = mine
    ? `My ${year} challenge on Peak Fiction: ${[mine.anime.goal ? `${mine.anime.done} of ${mine.anime.goal} anime` : null, mine.manga.goal ? `${mine.manga.done} of ${mine.manga.goal} manga` : null].filter(Boolean).join(', ')}`
    : '';
  return (
    <Box style={s.root} testID="challenge">
      <Box style={s.head}>
        <Text as="h2" style={s.title}>{`${year} challenge`}</Text>
        <Text as="p" style={s.lede}>
          {mine ? `${data && data.joined > 1 ? `You and ${data.joined - 1} ${data.joined === 2 ? 'other person' : 'others'} are in.` : 'You are in.'}` : 'Pick how many anime and manga you want to finish this year, and see how you keep up.'}
        </Text>
      </Box>
      {!data && loaded.state === 'loading' ? <Skeleton kind="rows" count={2} label="Loading the challenge" /> : null}
      {!data && loaded.state === 'error' ? <Text style={s.hint}>{loaded.message}</Text> : null}
      {data && mine && !editing ? (
        <>
          <Box style={s.meters} testID="my-challenge">
            <ChallengeMeter what="anime" tally={mine.anime} year={year} testID="my-anime" />
            <ChallengeMeter what="manga" tally={mine.manga} year={year} testID="my-manga" />
          </Box>
          <Box style={s.actions}>
            <ShareBar text={shareText} path="/discover" testID="challenge-share" />
            <Button size="sm" variant="ghost" onPress={() => setEditing(true)} testID="goal-edit">Change goal</Button>
          </Box>
        </>
      ) : null}
      {data && viewer && (!mine || editing) ? (
        <GoalForm year={year} current={mine} onSaved={(next) => { setSaved(next); setEditing(false); }} onCancel={editing ? () => setEditing(false) : undefined} />
      ) : null}
      {data && viewer === null ? <Box style={s.actions}><Button size="sm" href="/more" testID="challenge-sign-in">Sign in to set your goal</Button></Box> : null}
      {others.length > 0 ? (
        <Box>
          <Text as="h3" style={s.peopleHead}>{mine ? 'Everyone else' : 'Who is in'}</Text>
          <Box as="ul" style={s.people} testID="challenge-people">
            {others.map((p) => {
              const name = p.person.displayName ?? p.person.handle ?? 'Someone';
              return (
                <Box as="li" key={p.person.did} style={s.person}>
                  <Pressable style={s.who} href={profileHref(p.person)} label={`${name}, profile`}>
                    <Avatar name={name} src={p.person.avatarUrl} />
                    <Text style={s.name} numberOfLines={1}>{name}</Text>
                  </Pressable>
                  <Box style={s.meters}>
                    <ChallengeMeter small what="anime" tally={p.anime} year={year} />
                    <ChallengeMeter small what="manga" tally={p.manga} year={year} />
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}

/**
 * This year's challenge, small, for Home. Shows your progress, or a nudge to set a goal.
 * Draws nothing signed out, and nothing while loading: Home has enough placeholders already.
 */
export function ChallengeSummary() {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  const loaded = useLoad(() => client.challenge(libraryVersion || undefined), [viewer?.did ?? null, libraryVersion], `challenge:${viewer?.did ?? ''}`);
  if (!viewer || loaded.state !== 'done') return null;
  const { year, mine } = loaded.data;
  return (
    <Section title={`${year} challenge`} action={{ label: mine ? 'Everyone' : 'Set a goal', href: '/discover' }}>
      {mine ? (
        <Box style={s.summary} testID="home-challenge">
          <ChallengeMeter small what="anime" tally={mine.anime} year={year} />
          <ChallengeMeter small what="manga" tally={mine.manga} year={year} />
          <Text style={s.hint}>{[mine.anime.goal ? `Anime: ${paceNote(mine.anime, year, new Date()).toLowerCase()}` : null, mine.manga.goal ? `Manga: ${paceNote(mine.manga, year, new Date()).toLowerCase()}` : null].filter(Boolean).join(' · ')}</Text>
        </Box>
      ) : (
        <Text style={s.hint} testID="home-challenge-empty">{`Pick how many anime and manga you want to finish in ${year}, and see how you keep up.`}</Text>
      )}
    </Section>
  );
}

/** Your challenges from earlier years and how each ended, for the More screen. Draws nothing when there are none. */
export function PastChallenges() {
  const s = useStyles(styles);
  const { client, viewer } = useAppData();
  const loaded = useLoad(() => client.pastChallenges(), [viewer?.did ?? null], `challenge-past:${viewer?.did ?? ''}`);
  if (!viewer || loaded.state !== 'done' || loaded.data.length === 0) return null;
  return (
    <Section title="Past challenges">
      <Box as="ul" style={s.people} testID="past-challenges">
        {loaded.data.map((c) => (
          <Box as="li" key={c.year} style={s.person}>
            <Text style={s.name}>{String(c.year)}</Text>
            <Box style={s.meters}>
              <ChallengeMeter small what="anime" tally={c.anime} year={c.year} />
              <ChallengeMeter small what="manga" tally={c.manga} year={c.year} />
            </Box>
            <Text style={s.hint}>{[c.anime.goal ? `Anime: ${paceNote(c.anime, c.year, new Date()).toLowerCase()}` : null, c.manga.goal ? `Manga: ${paceNote(c.manga, c.year, new Date()).toLowerCase()}` : null].filter(Boolean).join(' · ')}</Text>
          </Box>
        ))}
      </Box>
    </Section>
  );
}
