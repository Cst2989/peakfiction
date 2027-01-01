'use client';
import { Button } from '../Button/Button';
import { useAppData } from '../../data/AppData';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Mark } from '../../primitives/Mark';
import { Text } from '../../primitives/Text';
import { AppNav } from './AppNav';
import type { AppNavProps } from './AppNav';
import { guestStyles } from './AppNav.styles';

/** What stands in for the menu when nobody is signed in: the name, and the way in. Wide screens only; phones get the page alone. */
function GuestNav({ signIn, topInset = 0 }: { signIn: boolean; topInset?: number }) {
  const s = useStyles(guestStyles);
  return (
    <Box as="nav" role="navigation" label="Main" style={s.root} dynamic={topInset ? { paddingTop: topInset } : undefined} testID="guest-bar">
      <Box style={s.inner}>
        <Box style={s.start}>
          <Pressable style={s.brand} href="/" label="Peak Fiction, start page" testID="guest-home">
            <Mark style={s.mark} />
            <Text style={s.brandText}>Peak Fiction</Text>
          </Pressable>
          <Button size="sm" variant="ghost" href="/about" testID="guest-about">About</Button>
        </Box>
        {signIn ? <Button size="sm" href="/" testID="guest-sign-in">Sign in</Button> : null}
      </Box>
    </Box>
  );
}

/** The menu for someone signed in. Signed out there is no menu: the places in it are not open to them. */
export function MainNav({ guestSignIn = true, ...nav }: AppNavProps & { /** Signed out: whether to offer Sign in. Not on the welcome page, which is the sign-in. */ guestSignIn?: boolean }) {
  const { signedOut } = useAppData();
  return signedOut ? <GuestNav signIn={guestSignIn} topInset={nav.topInset} /> : <AppNav {...nav} />;
}
