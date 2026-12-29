'use client';
import NextLink from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { AppDataProvider, AppShell, LinkProvider, MainNav, TABS, createClient, tabFor } from '@peakfiction/ui';
import type { LinkComponentProps } from '@peakfiction/ui';

function Link({ href, children, ...rest }: LinkComponentProps) {
  return <NextLink href={href} {...rest}>{children}</NextLink>;
}

// Where this visit came from: a word in the link (?ref=reddit), or else the site that linked here.
// Kept for this tab only, and sent once at sign-in so we can tell which places bring people who stay.
const FROM_KEY = 'pf-from';
function noteArrival(): void {
  try {
    if (window.sessionStorage.getItem(FROM_KEY) !== null) return;
    const params = new URLSearchParams(window.location.search);
    const named = params.get('ref') ?? params.get('utm_source');
    let host = '';
    if (!named && document.referrer) {
      const from = new URL(document.referrer).hostname;
      if (from !== window.location.hostname) host = from;
    }
    window.sessionStorage.setItem(FROM_KEY, (named ?? host).slice(0, 40));
  } catch {
    // Storage refused or an odd referrer: we just do not know where they came from.
  }
}

// Sign-in leaves the app for the person's own server, then comes back.
const signIn = (handle: string) => {
  let from = '';
  try {
    from = window.sessionStorage.getItem(FROM_KEY) ?? '';
  } catch {
    from = '';
  }
  window.location.assign(`/api/oauth/login?handle=${encodeURIComponent(handle)}${from ? `&from=${encodeURIComponent(from)}` : ''}`);
};

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(noteArrival, []);
  const router = useRouter();
  // The browser proves who is asking with a cookie, so the client needs no token.
  const client = useMemo(() => createClient({ baseUrl: '' }), []);
  const current = tabFor(pathname);
  // Back returns to the page before this one. On the first page of a visit there is none of ours to return to
  // (the browser's own history may hold another site), so Back goes to the page this one belongs under.
  const pages = useRef<string[]>([]);
  useEffect(() => {
    if (pages.current[pages.current.length - 1] !== pathname) pages.current.push(pathname);
  }, [pathname]);
  // The pages a signed-out visitor can read. Everywhere else they are shown the welcome page, which is the sign-in.
  const open = pathname === '/about' || pathname.startsWith('/title/');
  return (
    <LinkProvider component={Link} navigate={(href) => router.push(href)} back={(fallback) => (pages.current.length > 1 ? router.back() : router.push(fallback))}>
      <AppDataProvider client={client} signIn={signIn}>
        <AppShell nav={<MainNav items={TABS} current={current} guestSignIn={open} />}>{children}</AppShell>
      </AppDataProvider>
    </LinkProvider>
  );
}
