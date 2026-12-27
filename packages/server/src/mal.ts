// Reads a MyAnimeList export file (the XML from myanimelist.net/panel.php?go=export).
// Pure: no database, no network. The file is someone's upload, so every value is checked.
import type { Media, Status } from './lexicon';

export type MalItem = {
  media: Media;
  malId: string;
  title: string;
  status: Status;
  progress: number;
  score: number | null;
  review: string | null;
  startedAt: string | null;
  finishedAt: string | null;
};

const STATUS: Record<string, Status> = {
  watching: 'inProgress', reading: 'inProgress',
  completed: 'completed',
  'on-hold': 'onHold', 'on hold': 'onHold',
  dropped: 'dropped',
  'plan to watch': 'planned', 'plan to read': 'planned',
  // Older exports use numbers.
  '1': 'inProgress', '2': 'completed', '3': 'onHold', '4': 'dropped', '6': 'planned',
};

/** A numbered character, or the replacement mark when the number is not a character at all. */
const codePoint = (n: number): string => (Number.isInteger(n) && n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '\ufffd');
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (raw: string): string => {
  const cdata = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(raw.trim());
  if (cdata) return cdata[1] ?? '';
  return raw.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name.startsWith('#x') || name.startsWith('#X')) return codePoint(parseInt(name.slice(2), 16));
    if (name.startsWith('#')) return codePoint(parseInt(name.slice(1), 10));
    return ENTITIES[name.toLowerCase()] ?? whole;
  }).trim();
};

function field(block: string, tag: string): string {
  const m = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(block);
  return m ? decode(m[1] ?? '') : '';
}

/** MAL writes unknown dates as 0000-00-00 and unknown parts as 00. Only full real dates are kept. */
function date(raw: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1950 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const at = new Date(Date.UTC(y, mo - 1, d));
  return at.getUTCDate() === d ? at.toISOString() : null;
}

const count = (raw: string): number => {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n <= 100_000 ? n : 0;
};

export function parseMalExport(xml: string): MalItem[] {
  const items: MalItem[] = [];
  const seen = new Set<string>();
  for (const [media, idTag, titleTag, progressTag] of [
    ['anime', 'series_animedb_id', 'series_title', 'my_watched_episodes'],
    ['manga', 'manga_mangadb_id', 'manga_title', 'my_read_chapters'],
  ] as const) {
    // Walked by position, not by pattern: a file of openings with no closings would otherwise be re-read from each one.
    const open = `<${media}>`;
    const close = `</${media}>`;
    for (let at = xml.indexOf(open); at !== -1; ) {
      const end = xml.indexOf(close, at + open.length);
      if (end === -1) break;
      const block = xml.slice(at + open.length, end);
      at = xml.indexOf(open, end + close.length);
      const malId = field(block, idTag);
      const status = STATUS[field(block, 'my_status').toLowerCase()];
      if (!/^\d{1,9}$/.test(malId) || !status || seen.has(`${media}:${malId}`)) continue;
      seen.add(`${media}:${malId}`);
      const score = Number(field(block, 'my_score'));
      const review = field(block, 'my_comments').slice(0, 5000);
      items.push({
        media,
        malId,
        title: field(block, titleTag).slice(0, 300) || `MyAnimeList ${media} ${malId}`,
        status,
        progress: count(field(block, progressTag)),
        score: Number.isInteger(score) && score >= 1 && score <= 10 ? score : null,
        review: review || null,
        startedAt: date(field(block, 'my_start_date')),
        finishedAt: date(field(block, 'my_finish_date')),
      });
    }
  }
  return items;
}
