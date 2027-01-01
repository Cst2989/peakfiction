// Sign-in for the phone app. The app never sees the person's atproto tokens:
// it opens our server's sign-in in the system browser, gets a one-time code
// back through a deep link, and swaps the code for a session token that is
// kept in the device's secure storage.
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AppDataProvider, createClient, useAppData } from '@peakfiction/ui';

// Where the API lives. Set EXPO_PUBLIC_API_URL for a real device or a hosted API;
// the default reaches the web app's dev server from a simulator on the same machine.
export const API = process.env.EXPO_PUBLIC_API_URL || 'http://127.0.0.1:3100';
const TOKEN_KEY = 'pf_session';

function SignInBridge({ children, onToken }: { children: (signIn: (handle: string | null) => Promise<void>) => ReactNode; onToken: (token: string) => Promise<void> }) {
  const client = useMemo(() => createClient({ baseUrl: API }), []);
  const signIn = async (handle: string | null) => {
    // Where the browser hands the finished sign-in back. A built app has its own address. Inside
    // Expo Go it has none, and on Android the linking library picks it anyway, so the browser has
    // nowhere to go: there, Expo Go's own address for this project is used.
    const goHost = Constants.expoGoConfig ? Constants.expoConfig?.hostUri : null;
    const back = goHost ? `exp://${goHost}/--/auth` : Linking.createURL('auth');
    // The secret stays here; only its fingerprint goes through the browser. The code that comes back is useless without it.
    const proof = await client.appStart();
    const start = `${API}/api/oauth/login?${handle === null ? 'create=1' : `handle=${encodeURIComponent(handle)}`}&app_redirect=${encodeURIComponent(back)}&challenge=${proof.challenge}`;
    const result = await WebBrowser.openAuthSessionAsync(start, back);
    if (result.type !== 'success') return; // Closed by the person: nothing to report.
    const params = new URL(result.url).searchParams;
    const problem = params.get('error');
    if (problem) throw new Error(problem.slice(0, 200));
    const code = params.get('code');
    if (!code) throw new Error('Sign-in did not finish. Try again.');
    await onToken(await client.exchange(code, proof.verifier));
  };
  return <>{children(signIn)}</>;
}

/** Reloads who is signed in after a new token arrives. Must sit inside the provider. */
function Refresher({ version }: { version: number }) {
  const { refreshViewer, libraryChanged } = useAppData();
  useEffect(() => {
    if (version === 0) return;
    void refreshViewer().then(libraryChanged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
  return null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const token = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    SecureStore.getItemAsync(TOKEN_KEY).then((stored) => { token.current = stored; }, () => {}).finally(() => setReady(true));
  }, []);
  const client = useMemo(() => createClient({ baseUrl: API, token: () => token.current }), []);
  if (!ready) return null;
  return (
    <SignInBridge
      onToken={async (next) => {
        token.current = next;
        await SecureStore.setItemAsync(TOKEN_KEY, next);
        setVersion((n) => n + 1);
      }}
    >
      {(signIn) => (
        <AppDataProvider
          client={client}
          signIn={signIn}
          siteUrl={API}
          onSignedOut={async () => {
            token.current = null;
            await SecureStore.deleteItemAsync(TOKEN_KEY);
          }}
        >
          <Refresher version={version} />
          {children}
        </AppDataProvider>
      )}
    </SignInBridge>
  );
}
