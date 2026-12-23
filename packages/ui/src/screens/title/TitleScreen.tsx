'use client';
import { useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { Panel } from '../../components/Panel/Panel';
import { scoreWord } from '../../components/Score/Score';
import { StatusDot } from '../../components/Status/StatusChip';
import { STATUSES, statusWord } from '../../components/Status/status';
import type { Status } from '../../components/Status/status';
import { Stepper } from '../../components/Stepper/Stepper';
import { useAppData, useLoad } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { titleMeta } from '../../data/format';
import type { Entry, TitleDetail } from '../../data/types';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { useNavigate } from '../../primitives/LinkProvider';
import { Text } from '../../primitives/Text';
import { styles } from './TitleScreen.styles';

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const SITES: Record<string, string> = { myanimelist: 'MyAnimeList', anilist: 'AniList', kitsu: 'Kitsu', anidb: 'AniDB', mangabaka: 'MangaBaka', mangaupdates: 'MangaUpdates', 'anime-planet': 'Anime-Planet', ann: 'Anime News Network' };
const STATE: Record<string, string> = { finished: 'Finished', completed: 'Finished', ongoing: 'Still running', releasing: 'Still running', upcoming: 'Not out yet', hiatus: 'On a break', cancelled: 'Cancelled' };
const ROLES: Record<string, string> = { author: 'Story', artist: 'Art', studio: 'Studio', producer: 'Produced by' };

type Draft = { status: Status | null; progress: number; score: number | null; review: string };
const draftOf = (entry: Entry | null): Draft => ({ status: entry?.status ?? null, progress: entry?.progress ?? 0, score: entry?.score ?? null, review: entry?.review ?? '' });
const same = (a: Draft, b: Draft) => a.status === b.status && a.progress === b.progress && a.score === b.score && a.review.trim() === b.review.trim();

function Editor({ title, initial }: { title: TitleDetail; initial: Entry | null }) {
  const s = useStyles(styles);
  const { client, libraryChanged } = useAppData();
  const [saved, setSaved] = useState<Entry | null>(initial);
  const [draft, setDraft] = useState<Draft>(draftOf(initial));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const unit = title.media === 'anime' ? 'Episode' : 'Chapter';
  const dirty = !same(draft, draftOf(saved));
  const set = (patch: Partial<Draft>) => {
    setMessage(null);
    setDraft((d) => {
      const next = { ...d, ...patch };
      // Marking it completed means you reached the end.
      if (patch.status === 'completed' && title.total !== null) next.progress = title.totalFinal ? title.total : Math.max(d.progress, title.total);
      // The first step forward means you have started.
      if (patch.progress !== undefined && patch.progress > 0 && (d.status === null || d.status === 'planned')) next.status = 'inProgress';
      // Reaching the end finishes it, but only when the title itself has ended.
      if (patch.progress !== undefined && title.total !== null && title.totalFinal && patch.progress >= title.total) next.status = 'completed';
      return next;
    });
  };
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage(null);
    try {
      await work();
      libraryChanged();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof ApiError ? error.message : 'That did not save. Try again.' });
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    run(async () => {
      if (!draft.status) return;
      const entry = await client.saveEntry(title.id, { status: draft.status, progress: draft.progress, score: draft.score, review: draft.review.trim() || null });
      setSaved(entry);
      setDraft(draftOf(entry));
      setMessage({ kind: 'ok', text: saved ? 'Saved' : 'Added to My Fiction' });
    });
  const remove = () =>
    run(async () => {
      await client.removeEntry(title.id);
      setSaved(null);
      setDraft(draftOf(null));
      setMessage({ kind: 'ok', text: 'Removed from My Fiction' });
    });

  return (
    <Box style={s.main} testID="entry-editor">
      <Box style={s.group}>
        <Text as="h2" style={s.groupLabel}>Status</Text>
        <ChoiceGroup testID="status-picker">
          {STATUSES.map((status) => (
            <Choice key={status} selected={draft.status === status} onPress={() => set({ status })} before={draft.status === status ? null : <StatusDot status={status} />} testID={`status-${status}`}>
              {statusWord(status, title.media)}
            </Choice>
          ))}
        </ChoiceGroup>
      </Box>

      <Box style={s.group}>
        <Text as="h2" style={s.groupLabel}>Progress</Text>
        <Stepper value={draft.progress} total={title.total} totalFinal={title.totalFinal} unit={unit} onChange={(progress) => set({ progress })} testID="progress" />
      </Box>

      <Box style={s.group}>
        <Text as="h2" style={s.groupLabel}>Your score</Text>
        <ChoiceGroup testID="score-picker">
          {SCORES.map((n) => (
            <Choice key={n} shape="square" selected={draft.score === n} onPress={() => set({ score: draft.score === n ? null : n })} label={`${n} out of 10, ${scoreWord(n)}`} testID={`score-${n}`}>
              {String(n)}
            </Choice>
          ))}
        </ChoiceGroup>
        <Text style={s.hint} live="polite" testID="score-word">{draft.score ? `${draft.score} · ${scoreWord(draft.score)}` : 'No score. Tap a number, tap it again to clear.'}</Text>
      </Box>

      <Box style={s.group}>
        <Text as="h2" style={s.groupLabel}>Review</Text>
        <Field multiline value={draft.review} onChangeText={(review) => set({ review })} label="Your review" placeholder="What did you think? Optional." maxLength={5000} testID="review-input" />
        <Text style={s.hint}>Public. Saved to your own account along with the rest of this entry.</Text>
      </Box>

      <Box style={s.actions}>
        <Button onPress={save} disabled={busy || !draft.status || (saved !== null && !dirty)} testID="save-entry">
          {saved ? 'Save changes' : 'Add to My Fiction'}
        </Button>
        {saved ? <Button variant="ghost" onPress={remove} disabled={busy} testID="remove-entry">Remove</Button> : null}
        {message ? <Text style={message.kind === 'ok' ? s.saved : s.error} live={message.kind === 'ok' ? 'polite' : 'assertive'} testID="entry-message">{message.text}</Text> : null}
        {!message && !draft.status ? <Text style={s.saved}>Pick a status to add it.</Text> : null}
      </Box>
    </Box>
  );
}

function Facts({ title }: { title: TitleDetail }) {
  const s = useStyles(styles);
  const credits = new Map<string, string[]>();
  // Some sources give names in lower case.
  const proper = (name: string) => (name === name.toLowerCase() ? name.replace(/(^|[\s(-])\p{L}/gu, (m) => m.toUpperCase()) : name);
  for (const c of title.credits) credits.set(c.role, [...(credits.get(c.role) ?? []), proper(c.name)]);
  const links = title.externalIds.filter((x) => SITES[x.site]).map((x) => SITES[x.site]);
  const facts: Array<[string, string]> = [];
  if (STATE[title.status]) facts.push(['Release', STATE[title.status] ?? '']);
  if (title.volumes) facts.push(['Volumes', String(title.volumes)]);
  for (const [role, names] of credits) facts.push([ROLES[role] ?? role, names.slice(0, 4).join(', ')]);
  if (title.genres.length) facts.push(['Genres', title.genres.join(', ')]);
  if (title.otherTitles.length) facts.push(['Also known as', title.otherTitles.join(' · ')]);
  if (links.length) facts.push(['Also listed on', links.join(', ')]);
  return (
    <Box style={s.side}>
      <Box style={s.facts} testID="title-facts">
        {facts.map(([label, value]) => (
          <Box key={label} style={s.fact}>
            <Text style={s.factLabel}>{label}</Text>
            <Text style={s.factValue}>{value}</Text>
          </Box>
        ))}
      </Box>
      <Text style={s.credit}>{`${title.source.attribution} ${title.source.licence}.`}</Text>
    </Box>
  );
}

export function TitleScreen({ id, topInset, onBack }: { id: number; topInset?: number; /** Phone app: shows a Back button, since there is no browser one. */ onBack?: () => void }) {
  const s = useStyles(styles);
  const { client, viewer } = useAppData();
  const navigate = useNavigate();
  const loaded = useLoad(() => client.title(id), [id, viewer?.did ?? null], `title:${id}:${viewer?.did ?? ''}`);

  return (
    <Page testID="screen-title" topInset={topInset}>
      {onBack ? <Box style={s.back}><Button variant="ghost" size="sm" onPress={onBack} testID="back">Back</Button></Box> : null}
      {loaded.state === 'loading' ? <Skeleton kind="title" label="Loading this title" testID="title-loading" /> : null}
      {loaded.state === 'error' ? (
        <Box style={s.main}>
          <Text as="h1" style={s.title}>Title not found</Text>
          <Text as="p" style={s.note} testID="title-error">{loaded.message}</Text>
          <Box style={s.actions}><Button variant="secondary" onPress={() => navigate('/search')}>Back to search</Button></Box>
        </Box>
      ) : null}
      {loaded.state === 'done' ? (
        <>
          <Box style={s.head}>
            <CoverArt title={loaded.data.title.title} src={loaded.data.title.cover} size="feed" />
            <Box style={s.names}>
              <Text as="h1" style={s.title} testID="title-name">{loaded.data.title.title}</Text>
              {loaded.data.title.nativeTitle ? <Text style={s.native} lang={loaded.data.title.nativeTitle.lang}>{loaded.data.title.nativeTitle.text}</Text> : null}
              <Text style={s.meta}>{titleMeta(loaded.data.title)}</Text>
            </Box>
          </Box>
          <Box style={s.columns}>
            {viewer ? (
              <Editor key={`${id}-${viewer.did}`} title={loaded.data.title} initial={loaded.data.entry} />
            ) : (
              <Box style={s.main}>
                <Panel
                  title="Track this title"
                  body="Sign in to set a status, count episodes or chapters, score it and write a review. Your entries are saved to your own account."
                  action={<Button size="sm" href="/more" testID="sign-in-prompt">Sign in</Button>}
                />
              </Box>
            )}
            <Facts title={loaded.data.title} />
          </Box>
        </>
      ) : null}
    </Page>
  );
}
