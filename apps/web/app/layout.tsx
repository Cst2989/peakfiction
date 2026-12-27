import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@peakfiction/tokens/tokens.css';
import './fonts.css';
import '@peakfiction/ui/ui.css';
import './guest.css';
import { bootScript } from '@peakfiction/ui';
import { Shell } from './Shell';

export const metadata: Metadata = { metadataBase: new URL(process.env.PUBLIC_URL ?? 'http://127.0.0.1:3100'), title: 'Peak Fiction', description: 'Track anime and manga. You own your library.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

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
