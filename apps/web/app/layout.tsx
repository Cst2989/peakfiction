import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@peakfiction/tokens/tokens.css';
import './fonts.css';
import '@peakfiction/ui/ui.css';
import { themeBootScript } from '@peakfiction/ui';
import { Shell } from './Shell';

export const metadata: Metadata = { title: 'Peak Fiction', description: 'Track anime and manga. You own your library.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The boot script may set data-theme before React starts, so the attribute can differ from the server's.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
