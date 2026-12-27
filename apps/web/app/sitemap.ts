import type { MetadataRoute } from 'next';

const site = (process.env.PUBLIC_URL ?? 'http://127.0.0.1:3100').replace(/\/+$/, '');

/** The fixed public pages. Title pages are found by following links from these. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/discover', '/search', '/about'].map((path) => ({ url: `${site}${path}`, changeFrequency: path === '/about' ? 'monthly' : 'daily' }));
}
