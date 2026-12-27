import type { MetadataRoute } from 'next';

const site = (process.env.PUBLIC_URL ?? 'http://127.0.0.1:3100').replace(/\/+$/, '');

/** Search engines may read the public pages; not the API, account pages or the developer pages. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/more', '/import/', '/dev/', '/my-fiction'] }], sitemap: `${site}/sitemap.xml` };
}
