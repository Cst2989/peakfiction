'use client';
import { useEffect, useRef, useState } from 'react';
import { Page } from '../../components/Page/Page';
import { PersonRow } from '../../components/PersonRow/PersonRow';
import { Section } from '../../components/Section/Section';
import { ResultGroup } from '../../components/ResultGroup/ResultGroup';
import { SearchField } from '../../components/SearchField/SearchField';
import type { Status } from '../../components/Status/status';
import { useAppData } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { profileHref } from '../../data/format';
import type { Viewer } from '../../data/types';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useToast } from '../../components/Toast/Toast';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { useNavigate } from '../../primitives/LinkProvider';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './SearchScreen.styles';
import type { SearchEntry, SearchGroup } from './types';

type State = { kind: 'idle' } | { kind: 'loading' } | { kind: 'done'; query: string; groups: SearchGroup[]; people: Viewer[] } | { kind: 'error' };

function SearchPage({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { client, viewer, libraryChanged, libraryVersion } = useAppData();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [library, setLibrary] = useState<ReadonlyMap<number, Status>>(new Map());
  const [busy, setBusy] = useState<ReadonlySet<number>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const toast = useToast();
  const queue = useRef(new Map<number, Promise<void>>());

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setState({ kind: 'idle' });
      return;
    }
    const controller = new AbortController();
    // Wait for a pause in typing, and drop the answer to any older query.
    const timer = setTimeout(() => {
      setState((prev) => (prev.kind === 'done' ? prev : { kind: 'loading' }));
      client.search(q, controller.signal).then(
        (found) => {
          if (controller.signal.aborted) return;
          setLibrary(found.library);
          setState({ kind: 'done', query: q, groups: found.groups, people: found.people });
        },
        () => { if (!controller.signal.aborted) setState({ kind: 'error' }); },
      );
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // Reload when the library changes elsewhere, so the buttons stay true.
  }, [query, client, viewer?.did, libraryVersion]);

  const put = (id: number, status: Status | undefined) => setLibrary((m) => { const next = new Map(m); if (status) next.set(id, status); else next.delete(id); return next; });
  const failed = (error: unknown) => setProblem(error instanceof ApiError ? error.message : 'That did not save, so it was put back.');

  // Both show at once and save behind the scenes. A save that fails puts the button back.
  const add = (entry: SearchEntry) => {
    if (!viewer) {
      navigate('/more');
      return;
    }
    setProblem(null);
    put(entry.id, 'planned');
    setBusy((b) => new Set(b).add(entry.id));
    client.saveEntry(entry.id, { status: 'planned', progress: 0, score: null, review: null }).then(
      () => {
        toast('Added to My Fiction');
        libraryChanged();
      },
      (error: unknown) => {
        put(entry.id, undefined);
        failed(error);
      },
    ).finally(() => setBusy((b) => { const next = new Set(b); next.delete(entry.id); return next; }));
  };
  const setStatus = (entry: SearchEntry, status: Status) => {
    const before = library.get(entry.id);
    setProblem(null);
    put(entry.id, status);
    // Saves of one title go one after another, so a quick second tap is never overtaken by the first.
    const turn = (queue.current.get(entry.id) ?? Promise.resolve()).then(async () => {
      // What the account already holds is kept: only the status changes, and completing it fills in the progress.
      const { title, entry: held } = await client.title(entry.id);
      const progress = status === 'completed' && title.total !== null ? (title.totalFinal ? title.total : Math.max(held?.progress ?? 0, title.total)) : held?.progress ?? 0;
      await client.saveEntry(entry.id, { status, progress, score: held?.score ?? null, review: held?.review ?? null });
      libraryChanged();
    }).catch((error: unknown) => {
      put(entry.id, before);
      failed(error);
    });
    queue.current.set(entry.id, turn);
  };

  return (
    <Page testID="screen-search" topInset={topInset}>
      <Box style={s.column}>
        <Text as="h1" style={s.title}>Search</Text>
        <SearchField value={query} onChangeText={setQuery} label="Search anime, manga and people" placeholder="Title in any language, or a person" autoFocus testID="search-input" />
        {state.kind === 'idle' ? <Text as="p" style={s.note}>Type a title. Anime and manga of the same work show up together, and you can add either or both. Add one and pick its status right here.</Text> : null}
        {state.kind === 'loading' ? <Skeleton kind="rows" count={6} cover="sm" label="Searching" testID="search-loading" /> : null}
        {state.kind === 'error' ? <Text as="p" style={s.note} live="assertive" testID="search-error">Search is not answering. Check your connection and try again.</Text> : null}
        {problem ? <Text as="p" style={s.note} live="assertive" testID="search-problem">{problem}</Text> : null}
        {state.kind === 'done' && state.people.length > 0 ? (
          <Section title="People">
            <Box as="ul" style={s.people} testID="search-people">
              {state.people.map((p) => <PersonRow key={p.did} name={p.displayName ?? p.handle ?? 'Someone'} handle={p.handle} avatar={p.avatarUrl} href={profileHref(p)} testID={`person-${p.handle ?? p.did}`} />)}
            </Box>
          </Section>
        ) : null}
        {state.kind === 'done' && state.groups.length === 0 && state.people.length === 0 ? (
          <Text as="p" style={s.note} live="polite" testID="search-empty">{`Nothing matches "${state.query}". Try the title in another language.`}</Text>
        ) : null}
        {state.kind === 'done' && state.groups.length > 0 ? (
          <Box as="ul" style={s.list} testID="search-results">
            {state.groups.map((group) => <ResultGroup key={group.key} group={group} library={library} busy={busy} onAdd={add} onStatus={setStatus} />)}
          </Box>
        ) : null}
      </Box>
    </Page>
  );
}

/** Only for someone signed in: everyone else gets the welcome page. */
export const SearchScreen = signedInOnly(SearchPage);
