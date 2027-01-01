'use client';
import { useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Field } from '../../components/Field/Field';
import { Page } from '../../components/Page/Page';
import { useAppData, useLoad } from '../../data/AppData';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Icon } from '../../primitives/Icon';
import { Text } from '../../primitives/Text';
import { styles } from './ConnectScreen.styles';

type Props = {
  /** What the assistant sent the browser here with, as the address holds it after the question mark. */
  query: string;
  /** Starts a sign-in that comes back to this page. */
  onSignIn: (handle: string) => void;
  /** Sends the browser back to the assistant with the answer. */
  onDone: (redirect: string) => void;
  topInset?: number;
};

/**
 * Where a person approves an assistant such as Claude. It says which assistant is asking, what it will be
 * able to do and where the browser goes next, so a page that is not what it claims can be told apart.
 */
export function ConnectScreen({ query, onSignIn, onDone, topInset }: Props) {
  const s = useStyles(styles);
  const { client } = useAppData();
  const asked = useLoad(() => client.connectRequest(query), [query], `connect:${query}`);
  const [busy, setBusy] = useState<'allow' | 'refuse' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [handle, setHandle] = useState('');
  const answer = (allow: boolean) => {
    setBusy(allow ? 'allow' : 'refuse');
    setProblem(null);
    client.connectAnswer(query, allow).then(onDone).catch((e: unknown) => {
      setProblem(e instanceof Error ? e.message : 'That did not work. Try again.');
      setBusy(null);
    });
  };
  const signIn = () => {
    const clean = handle.trim().replace(/^@/, '');
    if (!/^[a-zA-Z0-9.-]{3,253}$/.test(clean) || !clean.includes('.')) {
      setProblem('Enter your full handle, such as name.bsky.social.');
      return;
    }
    setProblem(null);
    onSignIn(clean);
  };
  const r = asked.state === 'done' ? asked.data : null;
  return (
    <Page testID="screen-connect" topInset={topInset}>
      <Box style={s.root}>
        {asked.state === 'loading' ? <Text as="p" style={s.text} testID="connect-loading">Checking the request.</Text> : null}
        {asked.state === 'error' ? (
          <Box style={s.head}>
            <Text as="h1" style={s.title}>This request cannot be approved</Text>
            <Text as="p" style={s.text} testID="connect-bad">{asked.message || 'The link is incomplete or too old.'} Nothing was connected. Go back to your assistant and start the connection again.</Text>
          </Box>
        ) : null}
        {r ? (
          <>
            <Box style={s.head}>
              <Text as="h1" style={s.title}>{`Connect ${r.assistant} to Peak Fiction`}</Text>
              <Text as="p" style={s.text}>{r.viewer ? `You are signed in as ${r.viewer.handle ?? 'your account'}. It will act as this account and no other.` : 'Sign in first, so we know whose account it is asking for.'}</Text>
              <Text as="p" style={s.origin} testID="connect-origin">{`The request comes from ${r.returnsTo}`}</Text>
            </Box>
            {r.viewer ? (
              <Box style={s.card} testID="connect-card">
                <Box style={s.group}>
                  <Text as="h2" style={s.strong}>It will be able to</Text>
                  <Box style={s.point}><Icon name="check" style={s.yes} /><Text style={s.pointText}>Read your library, scores, reviews and lists, and what other people share on Peak Fiction</Text></Box>
                  {r.scope.includes('write') ? <Box style={s.point}><Icon name="check" style={s.yes} /><Text style={s.pointText} testID="connect-write">Create, change and delete your lists</Text></Box> : null}
                  {r.viewer.admin ? <Box style={s.point}><Icon name="check" style={s.yes} /><Text style={s.pointText} testID="connect-admin">Read the site's usage numbers, because this account runs Peak Fiction</Text></Box> : null}
                </Box>
                <Box style={s.group}>
                  <Text as="h2" style={s.strong}>It will not be able to</Text>
                  <Box style={s.point}><Icon name="close" style={s.no} /><Text style={s.pointMuted}>See your password, or post to Bluesky</Text></Box>
                  <Box style={s.point}><Icon name="close" style={s.no} /><Text style={s.pointMuted}>Add to your library, or change your scores and reviews</Text></Box>
                </Box>
                <Text as="p" style={s.small} testID="connect-returns">{`An assistant picks its own name, so anyone could call theirs ${r.assistant}. What cannot be faked is where your browser goes after you choose: ${r.returnsTo}. If that is not the assistant you are setting up, press Cancel. You can remove the connection at any time under Account.`}</Text>
                {r.known ? null : <Text as="p" style={s.error} testID="connect-unknown">{`Peak Fiction does not know ${r.returnsTo}. Allow only if you started this connection yourself, just now, in an assistant you trust. If a link or a message brought you here, press Cancel.`}</Text>}
                {problem ? <Text style={s.error} live="assertive" testID="connect-error">{problem}</Text> : null}
                <Box style={s.actions}>
                  <Button onPress={() => answer(true)} disabled={busy !== null} testID="connect-allow">{busy === 'allow' ? 'Connecting' : 'Allow'}</Button>
                  <Button variant="secondary" onPress={() => answer(false)} disabled={busy !== null} testID="connect-cancel">Cancel</Button>
                </Box>
              </Box>
            ) : (
              <Box style={s.card} testID="connect-sign-in">
                <Box style={s.form}>
                  <Field kind="handle" value={handle} onChangeText={setHandle} onSubmit={signIn} label="Your handle" placeholder="name.bsky.social" testID="connect-handle" />
                  {problem ? <Text style={s.error} live="assertive" testID="connect-error">{problem}</Text> : null}
                  <Box style={s.actions}>
                    <Button onPress={signIn} testID="connect-sign-in-go">Sign in</Button>
                  </Box>
                </Box>
                <Text as="p" style={s.small}>You approve the sign-in on your own server, then come back here to decide about the assistant.</Text>
              </Box>
            )}
          </>
        ) : null}
      </Box>
    </Page>
  );
}
