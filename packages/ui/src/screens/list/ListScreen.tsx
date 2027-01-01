'use client';
import { BackButton } from '../../components/BackButton/BackButton';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Choice, ChoiceGroup } from '../../components/Choice/Choice';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { Poster, PosterGrid } from '../../components/Poster/Poster';
import { Section } from '../../components/Section/Section';
import { ShareBar } from '../../components/ShareBar/ShareBar';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useAppData, useLoad } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { formatWord, listHref, profileHref, titleHref, titleMeta } from '../../data/format';
import type { ListDetail, PickedTitle } from '../../data/types';
import type { SearchEntry } from '../search/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { useNavigate } from '../../primitives/LinkProvider';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './ListScreen.styles';

/** The owner's tools: rename, describe, hide, reorder, take titles off, delete. */
function Editing({ list, onSaved, onDone }: { list: ListDetail; onSaved: (list: ListDetail) => void; onDone: () => void }) {
  const s = useStyles(styles);
  const { client, libraryChanged } = useAppData();
  const navigate = useNavigate();
  const [name, setName] = useState(list.name);
  const [description, setDescription] = useState(list.description ?? '');
  const [hidden, setHidden] = useState(list.hidden);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const run = (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    work().catch((error: unknown) => setProblem(error instanceof ApiError ? error.message : 'That did not save. Try again.')).finally(() => setBusy(false));
  };
  const save = () => run(async () => {
    onSaved(await client.updateList(list.rkey, { name, description: description.trim() || null, hidden }));
    libraryChanged();
    onDone();
  });
  const takeOff = (titleId: number) => run(async () => {
    onSaved(await client.setOnList(list.rkey, titleId, false));
    libraryChanged();
  });
  const move = (from: number, by: -1 | 1) => run(async () => {
    const ids = list.items.map((i) => i.id);
    const to = from + by;
    if (to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to] as number, ids[from] as number];
    onSaved(await client.updateList(list.rkey, { titleIds: ids }));
    libraryChanged();
  });
  const remove = () => run(async () => {
    await client.deleteList(list.rkey);
    libraryChanged();
    navigate('/my-fiction');
  });
  return (
    <Box style={s.form} testID="list-editing">
      <Field value={name} onChangeText={setName} label="List name" placeholder="List name" maxLength={100} testID="list-name-input" />
      <Field multiline value={description} onChangeText={setDescription} label="Description" placeholder="What is this list about? Optional." maxLength={1000} testID="list-description-input" />
      <Box style={s.visibility}>
        <Text style={s.label}>Who can see it</Text>
        <ChoiceGroup testID="list-visibility">
          <Choice selected={!hidden} onPress={() => setHidden(false)} testID="list-public">Public</Choice>
          <Choice selected={hidden} onPress={() => setHidden(true)} testID="list-hidden">Hidden</Choice>
        </ChoiceGroup>
        <Text style={s.summary}>{hidden
          ? 'Hidden: off your profile, out of the feed, and its link shows nothing to others. It is still saved in your account, where other apps on the same network could read it.'
          : 'Public: on your profile, in the feed of people who follow you, and anyone with the link can open it.'}</Text>
      </Box>
      <Box style={s.actions}>
        <Button onPress={save} disabled={busy || name.trim() === ''} testID="list-save">Save</Button>
        <Button variant="ghost" onPress={onDone} disabled={busy}>Cancel</Button>
        {sure
          ? <Button variant="danger" onPress={remove} disabled={busy} testID="list-delete-confirm">Yes, delete this list</Button>
          : <Button variant="ghost" onPress={() => setSure(true)} disabled={busy} testID="list-delete">Delete list</Button>}
      </Box>
      {sure ? <Text style={s.summary}>The titles stay in your library. Only the list goes.</Text> : null}
      {problem ? <Text style={s.error} live="assertive" testID="list-problem">{problem}</Text> : null}
      <Box as="ul" style={s.rows}>
        {list.items.map((item, i) => (
          <Box as="li" key={item.id} style={s.row}>
            <CoverArt title={item.title} src={item.cover} size="xs" />
            <Box style={s.rowText}>
              <Text style={s.rowTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={s.rowMeta} numberOfLines={1}>{titleMeta(item)}</Text>
            </Box>
            <Button size="sm" variant="ghost" onPress={() => move(i, -1)} disabled={busy || i === 0} label={`Move ${item.title} up`} testID={`list-up-${item.id}`}>Up</Button>
            <Button size="sm" variant="ghost" onPress={() => move(i, 1)} disabled={busy || i === list.items.length - 1} label={`Move ${item.title} down`} testID={`list-down-${item.id}`}>Down</Button>
            <Button size="sm" variant="ghost" onPress={() => takeOff(item.id)} disabled={busy} label={`Take ${item.title} off the list`} testID={`list-remove-${item.id}`}>Remove</Button>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** One title that can go on the list, with the button that puts it there. */
function AddRow({ id, title, cover, meta, note, on, busy, onAdd }: { id: number; title: string; cover: string | null; meta: string; note?: string; on: boolean; busy: boolean; onAdd: () => void }) {
  const s = useStyles(styles);
  return (
    <Box as="li" style={s.row} testID={`add-row-${id}`}>
      <CoverArt title={title} src={cover} size="sm" />
      <Pressable style={s.rowText} href={titleHref(id)} label={title}>
        <Text style={s.rowTitle} numberOfLines={1}>{title}</Text>
        <Text style={s.rowMeta} numberOfLines={1}>{meta}</Text>
        {note ? <Text style={s.rowMeta} numberOfLines={1}>{note}</Text> : null}
      </Pressable>
      {on
        ? <Text style={s.onList} live="polite" testID={`on-list-${id}`}>On the list</Text>
        : <Button size="sm" variant="secondary" icon="plus" onPress={onAdd} disabled={busy} label={`Add ${title} to the list`} testID={`list-add-${id}`}>Add</Button>}
    </Box>
  );
}

const entryMeta = (e: SearchEntry): string => [formatWord(e.format, e.media), e.year].filter(Boolean).join(' · ');

/**
 * Where the owner fills the list without leaving it: search for a title, or take one of the
 * suggestions, which follow what is already on the list.
 */
function Adding({ list, onSaved }: { list: ListDetail; onSaved: (list: ListDetail) => void }) {
  const s = useStyles(styles);
  const { client, libraryChanged } = useAppData();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; entries: SearchEntry[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [picks, setPicks] = useState<PickedTitle[] | null>(null);
  const on = new Set(list.items.map((i) => i.id));
  const asked = query.trim();

  useEffect(() => {
    if (asked.length < 2) { setFound(null); setSearching(false); return; }
    const stop = new AbortController();
    setSearching(true);
    const wait = setTimeout(() => {
      client.search(asked, stop.signal).then(
        (r) => { setFound({ query: asked, entries: r.groups.flatMap((g) => g.entries.map((e) => ({ ...e, title: e.title || g.title }))).slice(0, 8) }); setSearching(false); },
        () => { if (!stop.signal.aborted) { setFound({ query: asked, entries: [] }); setSearching(false); } },
      );
    }, 250);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [asked, client]);

  // Suggestions follow the list: asked for again whenever a title goes on or comes off.
  const version = list.items.map((i) => i.id).join(',');
  useEffect(() => {
    let live = true;
    client.listSuggestions(list.rkey, list.items.length).then((p) => { if (live) setPicks(p); }, () => { if (live) setPicks([]); });
    return () => { live = false; };
  }, [client, list.rkey, version]);

  const add = (titleId: number) => {
    setBusy(titleId);
    setProblem(null);
    client.setOnList(list.rkey, titleId, true).then(
      (next) => { onSaved(next); libraryChanged(); },
      (error: unknown) => setProblem(error instanceof ApiError ? error.message : 'That was not added. Try again.'),
    ).finally(() => setBusy(null));
  };
  const suggestions = (picks ?? []).filter((p) => !on.has(p.title.id)).slice(0, 6);
  return (
    <Box style={s.adding} testID="list-adding">
      <Section title="Add to this list">
        <Box style={s.addBody}>
        <Box style={s.search}>
          <Field value={query} onChangeText={setQuery} label="Search for a title to add" placeholder="Search anime and manga" maxLength={100} testID="list-add-search" />
        </Box>
        {problem ? <Text style={s.error} live="assertive" testID="list-add-problem">{problem}</Text> : null}
        {searching && !found ? <Skeleton kind="rows" count={3} cover="sm" label="Searching" testID="list-add-searching" /> : null}
        {found && found.entries.length === 0 && !searching ? <Text as="p" style={s.note} testID="list-add-none">{`Nothing found for "${found.query}".`}</Text> : null}
        {found && found.entries.length > 0 ? (
          <Box as="ul" style={s.rows} testID="list-add-results">
            {found.entries.map((e) => <AddRow key={e.id} id={e.id} title={e.title} cover={e.cover} meta={entryMeta(e)} on={on.has(e.id)} busy={busy !== null} onAdd={() => add(e.id)} />)}
          </Box>
        ) : null}
        </Box>
      </Section>
      {picks === null ? <Section title={list.items.length === 0 ? 'Start with your favourites' : 'Goes well with this list'}><Skeleton kind="rows" count={3} cover="sm" label="Finding suggestions" testID="list-suggest-loading" /></Section> : null}
      {suggestions.length > 0 ? (
        <Section title={list.items.length === 0 ? 'Start with your favourites' : 'Goes well with this list'}>
          <Box as="ul" style={s.rows} testID="list-suggestions">
            {suggestions.map((p) => <AddRow key={p.title.id} id={p.title.id} title={p.title.title} cover={p.title.cover} meta={titleMeta(p.title)} note={p.reason} on={false} busy={busy !== null} onAdd={() => add(p.title.id)} />)}
          </Box>
        </Section>
      ) : null}
    </Box>
  );
}

/** A list of titles someone put together. Anyone can open it; its owner can change it. */
function ListPage({ owner, rkey, topInset }: { owner: string; rkey: string; topInset?: number }) {
  const s = useStyles(styles);
  const { client, viewer, signedOut, libraryVersion } = useAppData();
  const loaded = useLoad(() => client.list(owner, rkey), [owner, rkey, viewer?.did ?? null, libraryVersion], `list:${owner.toLowerCase()}:${rkey}:${viewer?.did ?? ''}`);
  const [changed, setChanged] = useState<ListDetail | null>(null);
  const [editing, setEditing] = useState(false);
  const list = changed && changed.rkey === rkey ? changed : loaded.state === 'done' ? loaded.data.list : null;
  const mine = loaded.state === 'done' && loaded.data.mine;
  const ownerName = list ? list.owner.displayName ?? list.owner.handle ?? 'Someone' : '';
  return (
    <Page testID="screen-list" topInset={topInset}>
      {signedOut ? null : <BackButton to="/my-fiction" />}
      {loaded.state === 'loading' ? <Skeleton kind="rows" count={6} cover="sm" label="Loading this list" testID="list-loading" /> : null}
      {loaded.state === 'error' ? (
        <>
          <Text as="h1" style={s.name}>List not found</Text>
          <Text as="p" style={s.note} testID="list-error">It may have been deleted, or the link is wrong.</Text>
        </>
      ) : null}
      {list ? (
        <>
          <Box style={s.head}>
            <Text as="h1" style={s.name} testID="list-name">{list.name}</Text>
            {signedOut ? (
              // Profiles are for members: a visitor sees the name without a link that would lead to the welcome page.
              <Text style={s.byText}>{'A list by '}<Text style={s.byName}>{ownerName}</Text></Text>
            ) : (
              <Pressable style={s.by} href={profileHref(list.owner)} label={`${ownerName}, profile`}>
                <Text style={s.byText}>{'A list by '}<Text style={s.byName}>{ownerName}</Text></Text>
              </Pressable>
            )}
            {list.description ? <Text as="p" style={s.description} testID="list-description">{list.description}</Text> : null}
            <Text style={s.summary} testID="list-count">{`${list.hidden ? 'Hidden, only you can see it · ' : ''}${list.items.length} ${list.items.length === 1 ? 'title' : 'titles'}`}</Text>
          </Box>
          <Box style={s.actions}>
            {list.hidden ? null : <ShareBar primary text={`${list.name}, a list by ${ownerName} on Peak Fiction`} path={listHref(list.owner, list.rkey)} testID="list-share" />}
            {mine && !editing ? <Button size="sm" variant="ghost" onPress={() => setEditing(true)} testID="list-edit">Edit list</Button> : null}
          </Box>
          {mine && editing ? (
            <Editing list={list} onSaved={setChanged} onDone={() => setEditing(false)} />
          ) : list.items.length === 0 ? (
            <Text as="p" style={s.note} testID="list-empty">{mine ? 'Nothing on this list yet. Search below, or take a suggestion.' : 'Nothing on this list yet.'}</Text>
          ) : (
            <PosterGrid testID="list-items">
              {list.items.map((item) => <Poster key={item.id} title={item.title} meta={titleMeta(item)} cover={item.cover} href={titleHref(item.id)} />)}
            </PosterGrid>
          )}
          {list.items.some((item) => list.notes[String(item.id)]) ? (
            <Box as="ul" style={s.rows} testID="list-notes">
              {list.items.flatMap((item) => {
                const note = list.notes[String(item.id)];
                return note ? [
                  <Box as="li" key={item.id} style={s.row}>
                    <Box style={s.rowText}>
                      <Text style={s.rowTitle} numberOfLines={2}>{item.title}</Text>
                      <Text style={s.rowMeta}>{note}</Text>
                    </Box>
                  </Box>,
                ] : [];
              })}
            </Box>
          ) : null}
          {mine && !editing ? <Adding list={list} onSaved={setChanged} /> : null}
          {signedOut ? (
            <Section title="Make a list of your own">
              <Box style={s.addBody}>
                <Text as="p" style={s.note}>Peak Fiction keeps track of the anime and manga you watch and read. Sign in with your Bluesky account to score these, and to put your own list together.</Text>
                <Box style={s.actions}>
                  <Button href="/" testID="list-join">Sign in to Peak Fiction</Button>
                </Box>
              </Box>
            </Section>
          ) : null}
        </>
      ) : null}
    </Page>
  );
}

/** Open to anyone with the link: a public list is made to be shared. A hidden one shows as not found. */
export const ListScreen = ListPage;
