import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { NextConfig } from 'next';

// Local development reads the one .env at the repository root. Hosted
// environments set the variables themselves, and then there is no file.
const rootEnv = join(process.cwd(), '..', '..', '.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const dev = process.env.NODE_ENV !== 'production';
// What a page may load and where it may be shown. Scripts and styles only from this site
// (the framework needs its own inline ones), pictures from any https address since covers
// and avatars live on other sites, no plugins, and no other site may put us in a frame.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');
const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
];

const config: NextConfig = {
  headers: async () => [
    { source: '/:path*', headers: securityHeaders },
    // The welcome page is the same for everyone who is not signed in, so the host keeps a copy and
    // hands it out without waking the server: a new visitor never waits for a cold start. It refreshes
    // the copy in the background every ten minutes. Only sent when there is no session cookie, and the
    // copy is filed under "no session cookie", so someone signed in can never be given it.
    {
      source: '/',
      missing: [{ type: 'cookie', key: 'pf_session' }],
      headers: [
        { key: 'Netlify-CDN-Cache-Control', value: 'public, durable, s-maxage=600, stale-while-revalidate=604800' },
        { key: 'Netlify-Vary', value: 'cookie=pf_session' },
      ],
    },
  ],
  // Nothing is left outside the bundle on purpose. The database driver and the atproto libraries used to be
  // loaded from node_modules, about a thousand small files that a fresh copy of the server had to open one
  // by one before answering its first request: six seconds on the host. Bundled, they are a few files.
  // These packages ship TypeScript source.
  transpilePackages: ['@peakfiction/ui', '@peakfiction/tokens', '@peakfiction/catalog', '@peakfiction/server'],
  // Sign-in on a developer machine must use 127.0.0.1 (atproto rule), so the dev server has to accept it.
  allowedDevOrigins: ['127.0.0.1'],
  // The dev badge covers the first tab of the bottom bar.
  devIndicators: false,
};
export default config;
