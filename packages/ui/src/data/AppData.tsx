'use client';
import { TitlePeeks } from '../components/TitlePeek/TitlePeek';
import { ToastProvider } from '../components/Toast/Toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { currentOrigin } from '../primitives/share';
import { ApiError } from './client';
import type { Client } from './client';
import { KNOWN_KEY } from './known';
import type { LibraryItem, Viewer } from './types';

export type AppData = {
  client: Client;
  /** undefined while we are still finding out; null when signed out. */
  viewer: Viewer | null | undefined;
  /** True for the accounts that run the site. Only decides what is shown: the server checks again before answering. */
  admin: boolean;
  /** True when nobody is signed in, and while we are finding out for a browser that was not signed in last time. */
  signedOut: boolean;
  /** Starts sign-in for a handle. Each app does this its own way. */
  /** Starts sign-in for a handle. With null, starts a new account instead, for someone who has none. */
  signIn: (handle: string | null) => void | Promise<void>;
  signOut: () => Promise<void>;
  /** Call after sign-in finishes to load who is signed in. */
  refreshViewer: () => Promise<void>;
  /** Goes up every time the library changes, so screens showing it reload. */
  libraryVersion: number;
  libraryChanged: () => void;
  /** Turns a path in the app into a full web address that can be shared. */
  shareUrl: (path: string) => string;
};

const Ctx = createContext<AppData | null>(null);

export type AppDataProviderProps = {
  client: Client;
  /** Starts sign-in for a handle. With null, starts a new account instead, for someone who has none. */
  signIn: (handle: string | null) => void | Promise<void>;
  /** Phone app: forget the stored token. */
  onSignedOut?: () => void | Promise<void>;
  /** Phone app: the website's address, for links that get shared. The web app knows its own. */
  siteUrl?: string;
  children: ReactNode;
};

type Root = { dataset: Record<string, string | undefined> };
type Store = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void; removeItem: (key: string) => void };
const browser = globalThis as { localStorage?: Store; document?: { documentElement?: Root } };
function wasKnown(): boolean {
  try {
    // The phone app has no such store: it shows the app while it checks, as it always did.
    return browser.localStorage ? browser.localStorage.getItem(KNOWN_KEY) === '1' : true;
  } catch {
    return false;
  }
}
function setKnown(known: boolean): void {
  try {
    if (known) browser.localStorage?.setItem(KNOWN_KEY, '1');
    else browser.localStorage?.removeItem(KNOWN_KEY);
    const root = browser.document?.documentElement;
    if (root) {
      if (known) root.dataset.known = '1';
      else delete root.dataset.known;
    }
  } catch {
    // Private windows may refuse storage. The only cost is a moment of the welcome page.
  }
}
/** Called as sign-in starts: the browser comes back signed in, and should open on the app, not on the welcome page. */
export const expectSignIn = (): void => setKnown(true);
const never = () => () => {};
export function AppDataProvider({ client, signIn, onSignedOut, siteUrl, children }: AppDataProviderProps) {
  const [viewer, setViewer] = useState<Viewer | null | undefined>(undefined);
  const [admin, setAdmin] = useState(false);
  const [libraryVersion, setLibraryVersion] = useState(0);
  // One store of fetched pages for the whole app, so a list is still there when the reader comes back to it.
  const [queries] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }));
  const refreshViewer = useCallback(async () => {
    try {
      const who = await client.who();
      setAdmin(who.admin);
      setViewer(who.viewer);
    } catch {
      setAdmin(false);
      setViewer(null);
    }
  }, [client]);
  useEffect(() => {
    void refreshViewer();
  }, [refreshViewer]);
  // The server's pages are drawn signed out; the browser's own answer takes over once it is running.
  const known = useSyncExternalStore(never, wasKnown, () => false);
  useEffect(() => {
    if (viewer !== undefined) setKnown(viewer !== null);
  }, [viewer]);
  const signedOut = viewer === null || (viewer === undefined && !known);
  const value = useMemo<AppData>(
    () => ({
      client,
      viewer,
      admin,
      signedOut,
      signIn,
      refreshViewer,
      shareUrl: (path: string) => `${(siteUrl ?? currentOrigin()).replace(/\/$/, '')}${path}`,
      libraryVersion,
      // A time, not a count: it also tells the server to skip its caches for this person's next reads.
      libraryChanged: () => setLibraryVersion((n) => Math.max(Date.now(), n + 1)),
      signOut: async () => {
        try {
          await client.signOut();
        } finally {
          await onSignedOut?.();
          forgetLoaded();
          queries.clear();
          setAdmin(false);
          setViewer(null);
          setLibraryVersion((n) => Math.max(Date.now(), n + 1));
        }
      },
    }),
    [client, viewer, admin, signedOut, signIn, refreshViewer, libraryVersion, onSignedOut, siteUrl, queries],
  );
  return <QueryClientProvider client={queries}><Ctx.Provider value={value}><ToastProvider>{children}<TitlePeeks /></ToastProvider></Ctx.Provider></QueryClientProvider>;
}

export function useAppData(): AppData {
  const value = useContext(Ctx);
  if (!value) throw new Error('useAppData needs an AppDataProvider above it');
  return value;
}

export type Loaded<T> = { state: 'loading' } | { state: 'error'; message: string; signedOut: boolean } | { state: 'done'; data: T };

// The last answer for each key, kept for the life of the app. A screen opened again
// shows it at once and refreshes underneath, instead of starting from a blank.
const remembered = new Map<string, unknown>();
const remember = (key: string, data: unknown) => {
  remembered.delete(key);
  remembered.set(key, data);
  if (remembered.size > 60) remembered.delete(remembered.keys().next().value as string);
};
const inFlight = new Map<string, Promise<unknown>>();
/** Forget everything remembered: used when the person signs out, so nothing of theirs lingers. */
export const forgetLoaded = (): void => remembered.clear();

/**
 * Loads something when the screen shows and again whenever deps change. Late answers to old requests are dropped.
 * With a `key`, the last answer for that key is shown straight away while the fresh one loads.
 */
export function useLoad<T>(load: () => Promise<T>, deps: readonly unknown[], key?: string): Loaded<T> & { reload: () => void } {
  const [result, setResult] = useState<Loaded<T>>(() => (key !== undefined && remembered.has(key) ? { state: 'done', data: remembered.get(key) as T } : { state: 'loading' }));
  const [tick, setTick] = useState(0);
  const latest = useRef(load);
  latest.current = load;
  const shownKey = useRef(key);
  useEffect(() => {
    let live = true;
    // A different thing is being asked for: show what we remember of it, or a loading state, never the old thing.
    if (shownKey.current !== key) {
      shownKey.current = key;
      setResult(key !== undefined && remembered.has(key) ? { state: 'done', data: remembered.get(key) as T } : { state: 'loading' });
    }
    // Two parts of one screen asking for the same thing share one request.
    const sameAsk = key === undefined ? null : `${key}|${JSON.stringify(deps)}|${tick}`;
    let asked = sameAsk !== null ? (inFlight.get(sameAsk) as Promise<T> | undefined) : undefined;
    if (!asked) {
      asked = latest.current();
      if (sameAsk !== null) {
        const mine = asked;
        inFlight.set(sameAsk, mine);
        const done = () => { if (inFlight.get(sameAsk) === mine) inFlight.delete(sameAsk); };
        mine.then(done, done);
      }
    }
    asked.then(
      (data) => {
        if (key !== undefined) remember(key, data);
        if (live) setResult({ state: 'done', data });
      },
      (error: unknown) => {
        if (!live) return;
        const signedOut = error instanceof ApiError && error.status === 401;
        setResult({ state: 'error', signedOut, message: error instanceof ApiError ? error.message : 'Something went wrong. Try again.' });
      },
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, key, tick]);
  return { ...result, reload: () => setTick((n) => n + 1) };
}

/**
 * Everything the signed-in person has finished or is on now, of one kind: what the 3x3 is built
 * from, where all of it is sorted and searched at once. Lists of a library use `useLibrary`, a page at a time.
 */
export function useMyLibrary(media: 'anime' | 'manga'): Loaded<LibraryItem[]> & { reload: () => void } {
  const { client, viewer, libraryVersion } = useAppData();
  const signedOut = viewer === null;
  return useLoad(
    () => (signedOut ? Promise.resolve([]) : client.library({ media }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) return [];
      throw error;
    })),
    [signedOut, libraryVersion, media],
    `library:me:${media}`,
  );
}
