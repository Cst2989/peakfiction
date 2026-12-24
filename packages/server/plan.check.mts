import { connect } from '@peakfiction/catalog';
import { browseTitles } from './src/browse';
const { db, close } = connect();
for (const [by, media, offset] of [[{ creator: 'Masakuni Igarashi' }, 'manga', 0], [{ tag: 'broadcasting' }, 'manga', 0], [{ tag: 'comedy' }, 'manga', 0], [{ tag: 'comedy' }, 'manga', 1200], [{ tag: 'romance' }, 'anime', 0], [{ creator: 'mappa' }, 'anime', 0]] as const) {
  const t = Date.now(); const p = await browseTitles(db, by, { media, offset }); console.log(JSON.stringify(by), media, offset, Date.now() - t, 'ms', JSON.stringify(p.counts), p.next, p.items.slice(0, 3).map((i) => i.title).join(' | '));
}
await close();
