'use client';
import NextLink from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { AppDataProvider, AppShell, LinkProvider, MainNav, TABS, createClient } from '@peakfiction/ui';
import type { LinkComponentProps } from '@peakfiction/ui';

function Link({ href, children, ...rest }: LinkComponentProps) {
  return <NextLink href={href} {...rest}>{children}</NextLink>;
}

// Sign-in leaves the app for the person's own server, then comes back.
const signIn = (handle: string) => {
  window.location.assign(`/api/oauth/login?handle=${encodeURIComponent(handle)}`);
};

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // The browser proves who is asking with a cookie, so the client needs no token.
  const client = useMemo(() => createClient({ baseUrl: '' }), []);
  const current = TABS.find((tab) => tab.href === pathname)?.key ?? (pathname.startsWith('/title/') ? 'search' : pathname.startsWith('/discover/') ? 'discover' : 'home');
  // The pages a signed-out visitor can read. Everywhere else they are shown the welcome page, which is the sign-in.
  const open = pathname === '/about' || pathname.startsWith('/title/');
  return (
    <LinkProvider component={Link} navigate={(href) => router.push(href)}>
      <AppDataProvider client={client} signIn={signIn}>
        <AppShell nav={<MainNav items={TABS} current={current} guestSignIn={open} />}>{children}</AppShell>
      </AppDataProvider>
    </LinkProvider>
  );
}
