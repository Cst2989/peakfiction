'use client';
import NextLink from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { AppDataProvider, AppNav, AppShell, LinkProvider, TABS, createClient } from '@peakfiction/ui';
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
  return (
    <LinkProvider component={Link} navigate={(href) => router.push(href)}>
      <AppDataProvider client={client} signIn={signIn}>
        <AppShell nav={<AppNav items={TABS} current={current} />}>{children}</AppShell>
      </AppDataProvider>
    </LinkProvider>
  );
}
