import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { colors } from '@peakfiction/tokens';
import '@peakfiction/tokens/tokens.css';
import './fonts.css';
import '@peakfiction/ui/ui.css';
import './guest.css';
import { bootScript } from '@peakfiction/ui';
import { Shell } from './Shell';

const SITE = 'Peak Fiction';
const PITCH = 'Track your anime and manga: progress, scores and reviews. Your library is saved in your own Bluesky account, not in ours.';

// What a link to the site shows when it is pasted somewhere. Pages with more to say, such as a title, replace these.
export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_URL ?? 'http://127.0.0.1:3100'),
  title: `${SITE}: track your anime and manga`,
  description: PITCH,
  applicationName: SITE,
  appleWebApp: { title: SITE, capable: true, statusBarStyle: 'default' },
  openGraph: { type: 'website', siteName: SITE, title: `${SITE}: track your anime and manga`, description: PITCH, url: '/', locale: 'en_US' },
  twitter: { card: 'summary_large_image', title: `${SITE}: track your anime and manga`, description: PITCH },
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: colors.light.bg },
    { media: '(prefers-color-scheme: dark)', color: colors.dark.bg },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The boot script may set data-theme before React starts, so the attribute can differ from the server's.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
