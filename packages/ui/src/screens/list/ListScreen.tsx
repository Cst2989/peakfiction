'use client';
import { useState } from 'react';
import { Button } from '../../components/Button/Button';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { Poster, PosterGrid } from '../../components/Poster/Poster';
import { ShareBar } from '../../components/ShareBar/ShareBar';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useAppData, useLoad } from '../../data/AppData';
import { ApiError } from '../../data/client';
import { listHref, profileHref, titleHref, titleMeta } from '../../data/format';
import type { ListDetail } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { useNavigate } from '../../primitives/LinkProvider';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { styles } from './ListScreen.styles';

/** The owner's tools: rename, describe, take titles off, delete. */
function Editing({ list, onSaved, onDone }: { list: ListDetail; onSaved: (list: ListDetail) => void; onDone: () => void }) {
  const s = useStyles(styles);
  const { client, libraryChanged } = useAppData();
  const navigate = useNavigate();
  const [name, setName] = useState(list.name);
  const [description, setDescription] = useState(list.description ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const run = (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    work().catch((error: unknown) => setProblem(error instanceof ApiError ? error.message : 'That did not save. Try again.')).finally(() => setBusy(false));
  };
  const save = () => run(async () => {
    onSaved(await client.updateList(list.rkey, { name, description: description.trim() || null }));
    libraryChanged();
    onDone();
  });
  const takeOff = (titleId: number) => run(async () => {
    onSaved(await client.setOnList(list.rkey, titleId, false));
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
        {list.items.map((item) => (
          <Box as="li" key={item.id} style={s.row}>
            <CoverArt title={item.title} src={item.cover} size="xs" />
            <Box style={s.rowText}>
              <Text style={s.rowTitle} numberOfLines={1}>{item.title}</Text>
              <Text style={s.rowMeta} numberOfLines={1}>{titleMeta(item)}</Text>
            </Box>
            <Button size="sm" variant="ghost" onPress={() => takeOff(item.id)} disabled={busy} label={`Take ${item.title} off the list`} testID={`list-remove-${item.id}`}>Remove</Button>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** A list of titles someone put together. Anyone can open it; its owner can change it. */
export function ListScreen({ owner, rkey, topInset, onBack }: { owner: string; rkey: string; topInset?: number; /** Phone app: shows a Back button. */ onBack?: () => void }) {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  const loaded = useLoad(() => client.list(owner, rkey), [owner, rkey, viewer?.did ?? null, libraryVersion], `list:${owner.toLowerCase()}:${rkey}:${viewer?.did ?? ''}`);
  const [changed, setChanged] = useState<ListDetail | null>(null);
  const [editing, setEditing] = useState(false);
  const list = changed && changed.rkey === rkey ? changed : loaded.state === 'done' ? loaded.data.list : null;
  const mine = loaded.state === 'done' && loaded.data.mine;
  const ownerName = list ? list.owner.displayName ?? list.owner.handle ?? 'Someone' : '';
  return (
    <Page testID="screen-list" topInset={topInset}>
      {onBack ? <Box style={s.back}><Button variant="ghost" size="sm" onPress={onBack} testID="back">Back</Button></Box> : null}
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
            <Pressable style={s.by} href={profileHref(list.owner)} label={`${ownerName}, profile`}>
              <Text style={s.byText}>{'A list by '}<Text style={s.byName}>{ownerName}</Text></Text>
            </Pressable>
            {list.description ? <Text as="p" style={s.description} testID="list-description">{list.description}</Text> : null}
            <Text style={s.summary} testID="list-count">{`${list.items.length} ${list.items.length === 1 ? 'title' : 'titles'}`}</Text>
          </Box>
          <Box style={s.actions}>
            <ShareBar primary text={`${list.name}, a list by ${ownerName} on Peak Fiction`} path={listHref(list.owner, list.rkey)} testID="list-share" />
            {mine && !editing ? <Button size="sm" variant="ghost" onPress={() => setEditing(true)} testID="list-edit">Edit list</Button> : null}
          </Box>
          {mine && editing ? (
            <Editing list={list} onSaved={setChanged} onDone={() => setEditing(false)} />
          ) : list.items.length === 0 ? (
            <Text as="p" style={s.note}>{mine ? 'Nothing on this list yet. Open any title and add it from there.' : 'Nothing on this list yet.'}</Text>
          ) : (
            <PosterGrid testID="list-items">
              {list.items.map((item) => <Poster key={item.id} title={item.title} meta={titleMeta(item)} cover={item.cover} href={titleHref(item.id)} />)}
            </PosterGrid>
          )}
        </>
      ) : null}
    </Page>
  );
}
