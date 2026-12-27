import type { MetadataRoute } from 'next';
import { colors } from '@peakfiction/tokens';

/** What a phone or computer needs to add the site to its home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Peak Fiction',
    short_name: 'Peak Fiction',
    description: 'Track your anime and manga. Your library is saved in your own Bluesky account.',
    start_url: '/',
    display: 'standalone',
    background_color: colors.light.bg,
    theme_color: colors.light.summit,
    icons: [
      { src: '/icon/home', sizes: '192x192', type: 'image/png' },
      { src: '/icon/large', sizes: '512x512', type: 'image/png' },
    ],
  };
}
