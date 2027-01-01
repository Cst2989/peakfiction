import { ImageResponse } from 'next/og';
import { colors } from '@peakfiction/tokens';
import { app } from './server';

// The picture a shared link shows on Bluesky and other sites. Lists and reviews are drawn from words.
// A title's card also shows its cover, the way every site previews a work it links to: fetched from
// the catalog when the card is drawn, and never stored by us.
export const CARD_SIZE = { width: 1200, height: 630 };
const c = colors.dark;

type Font = { name: string; data: ArrayBuffer; weight: 700 | 800; style: 'normal' };
let fonts: Promise<Font[]> | null = null;

/** The site's own typefaces, fetched once from where the site serves them. Without them the card still draws. */
function loadFonts(): Promise<Font[]> {
  fonts ??= Promise.all(
    ([['Unbounded', 'Unbounded_800ExtraBold.ttf', 800], ['Manrope', 'Manrope_700Bold.ttf', 700]] as const).map(async ([name, file, weight]): Promise<Font | null> => {
      try {
        const response = await fetch(`${app().config.publicUrl}/fonts/${file}`);
        return response.ok ? { name, data: await response.arrayBuffer(), weight, style: 'normal' } : null;
      } catch {
        return null;
      }
    }),
  ).then((all) => all.filter((f): f is Font => f !== null));
  return fonts;
}

const clip = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export type Card = {
  /** The small line above the title, such as "A list by Dan". */
  kicker: string;
  title: string;
  /** Under the title: a review, or the names of what is on a list. */
  body?: string;
  /** A 1 to 10 score with its word, drawn large. */
  score?: { value: number; word: string };
  /** Bottom right, such as "12 titles". */
  foot?: string;
};

export async function cardImage({ kicker, title, body, score, foot }: Card): Promise<ImageResponse> {
  const loaded = await loadFonts();
  const display = loaded.some((f) => f.name === 'Unbounded') ? 'Unbounded' : 'sans-serif';
  const text = loaded.some((f) => f.name === 'Manrope') ? 'Manrope' : 'sans-serif';
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 64, backgroundColor: c.bg, color: c.ink, fontFamily: text, borderBottom: `16px solid ${c.screentone}` }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 30, color: c['ink-muted'] }}>{clip(kicker, 70)}</div>
          <div style={{ display: 'flex', marginTop: 16, fontFamily: display, fontSize: title.length > 40 ? 54 : 70, lineHeight: 1.12, color: c.ink }}>{clip(title, 80)}</div>
          {score ? (
            <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 28 }}>
              <div style={{ display: 'flex', fontFamily: display, fontSize: 84, color: c.screentone }}>{String(score.value)}</div>
              <div style={{ display: 'flex', fontSize: 34, color: c['ink-muted'], marginLeft: 10 }}>/10</div>
              <div style={{ display: 'flex', fontSize: 38, color: score.value === 10 ? c.screentone : c.ink, marginLeft: 24 }}>{score.word}</div>
            </div>
          ) : null}
          {body ? <div style={{ display: 'flex', marginTop: 24, fontSize: 32, lineHeight: 1.4, color: c.ink }}>{clip(body.replace(/\s+/g, ' '), score ? 105 : 230)}</div> : null}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', fontFamily: display, fontSize: 34, color: c.summit }}>Peak Fiction</div>
          {foot ? <div style={{ display: 'flex', fontSize: 28, color: c['ink-muted'] }}>{foot}</div> : null}
        </div>
      </div>
    ),
    { ...CARD_SIZE, fonts: loaded },
  );
}

/** Only the catalogs' own picture hosts are fetched, and never for long: a card must not wait on a slow picture. */
const COVER_HOSTS = ['cdn.mangabaka.org', 'cdn.myanimelist.net', 'media.kitsu.app', 'media.kitsu.io', 's4.anilist.co', 'cdn.anidb.net', 'cdn.anime-planet.com'];
const COVER_MAX = 3_000_000;

/** The cover as a picture the drawing library can place: JPEG or PNG, inside the card itself. Null when it cannot be had in time. */
async function coverData(link: string | null): Promise<string | null> {
  if (!link) return null;
  try {
    // The drawing library cannot read WebP. MangaBaka serves any format by the file ending.
    const url = new URL(link.replace(/\.webp$/, '.jpg'));
    if (url.protocol !== 'https:' || !COVER_HOSTS.includes(url.hostname)) return null;
    const response = await fetch(url, { signal: AbortSignal.timeout(2500), redirect: 'error' });
    const type = response.headers.get('content-type')?.split(';')[0] ?? '';
    if (!response.ok || (type !== 'image/jpeg' && type !== 'image/png')) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length === 0 || bytes.length > COVER_MAX) return null;
    return `data:${type};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

export type TitleCard = {
  /** Above the name: "Manga · 2020". */
  kicker: string;
  title: string;
  score?: { value: number; word: string };
  /** Up to three genres, drawn as chips. */
  genres: string[];
  /** "147 chapters". */
  length?: string | null;
  /** A link to the cover. The card draws without it when it does not load. */
  cover: string | null;
};

const COVER = { width: 352, height: 502 };

/** A title's card: its cover on the left, its own colours washed behind, then the name, the score and the genres. */
export async function titleCardImage({ kicker, title, score, genres, length, cover }: TitleCard): Promise<ImageResponse> {
  const [loaded, picture] = await Promise.all([loadFonts(), coverData(cover)]);
  const display = loaded.some((f) => f.name === 'Unbounded') ? 'Unbounded' : 'sans-serif';
  const text = loaded.some((f) => f.name === 'Manrope') ? 'Manrope' : 'sans-serif';
  const size = title.length > 44 ? 50 : title.length > 24 ? 62 : 76;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', backgroundColor: c.bg, color: c.ink, fontFamily: text }}>
        {/* The cover again, stretched over the whole card and dimmed: each title gets a card in its own colours. */}
        {picture ? <img src={picture} alt="" width={1200} height={630} style={{ position: 'absolute', top: 0, left: 0, width: 1200, height: 630, objectFit: 'cover', opacity: 0.38 }} /> : null}
        <div style={{ position: 'absolute', top: 0, left: 0, width: 1200, height: 630, display: 'flex', backgroundImage: `linear-gradient(90deg, ${c.bg}80 0%, ${c.bg}cc 40%, ${c.bg}f2 100%)` }} />
        <div style={{ position: 'absolute', left: 0, bottom: 0, width: 1200, height: 14, display: 'flex', backgroundColor: c.screentone }} />
        <div style={{ display: 'flex', width: '100%', height: '100%', padding: 64, paddingBottom: 78, alignItems: 'center' }}>
          {picture ? (
            <div style={{ display: 'flex', width: COVER.width, height: COVER.height, marginRight: 56, flexShrink: 0, borderRadius: 20, overflow: 'hidden', border: `2px solid ${c.line}`, boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6)' }}>
              <img src={picture} alt="" width={COVER.width} height={COVER.height} style={{ width: COVER.width, height: COVER.height, objectFit: 'cover' }} />
            </div>
          ) : null}
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, height: COVER.height, justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 30, color: c.screentone }}>{clip(kicker, 50)}</div>
              <div style={{ display: 'flex', marginTop: 14, fontFamily: display, fontSize: size, lineHeight: 1.1, color: c.ink }}>{clip(title, picture ? 64 : 90)}</div>
              {score ? (
                <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 26 }}>
                  <div style={{ display: 'flex', fontFamily: display, fontSize: 92, color: c.screentone }}>{score.value.toFixed(1)}</div>
                  <div style={{ display: 'flex', fontSize: 34, color: c['ink-muted'], marginLeft: 10 }}>/10</div>
                  <div style={{ display: 'flex', fontSize: 30, color: c['ink-muted'], marginLeft: 22 }}>{score.word}</div>
                </div>
              ) : null}
              <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: 22 }}>
                {/* Three at most, so they stay on one line above the name of the site. */}
                {[...(length ? [length] : []), ...genres].slice(0, 3).map((chip, i) => (
                  <div key={chip} style={{ display: 'flex', marginRight: 12, marginTop: 8, padding: '8px 20px', borderRadius: 999, fontSize: 26, color: i === 0 && length ? c.bg : c.ink, backgroundColor: i === 0 && length ? c.ink : 'transparent', border: `2px solid ${i === 0 && length ? c.ink : c['ink-muted']}` }}>{chip}</div>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ display: 'flex', fontFamily: display, fontSize: 32, color: c.summit }}>Peak Fiction</div>
              <div style={{ display: 'flex', fontSize: 26, color: c['ink-muted'], marginLeft: 18 }}>Track it, score it, review it</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...CARD_SIZE, fonts: loaded },
  );
}

export type ListCard = {
  /** "A list by Dan". */
  kicker: string;
  title: string;
  /** "10 titles". */
  count: string;
  /** Links to the covers of the first titles on the list, in order. */
  covers: Array<string | null>;
};

const STRIP = { width: 196, height: 280, gap: 23 };

/** A list's card: its name, then the covers of its first five titles side by side, numbered in the list's order. */
export async function listCardImage({ kicker, title, count, covers }: ListCard): Promise<ImageResponse> {
  const [loaded, pictures] = await Promise.all([loadFonts(), Promise.all(covers.slice(0, 5).map(coverData))]);
  const shown = pictures.filter((p): p is string => p !== null);
  const display = loaded.some((f) => f.name === 'Unbounded') ? 'Unbounded' : 'sans-serif';
  const text = loaded.some((f) => f.name === 'Manrope') ? 'Manrope' : 'sans-serif';
  const size = shown.length === 0 ? 76 : title.length > 34 ? 46 : 58;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative', padding: 64, paddingBottom: 78, backgroundColor: c.bg, color: c.ink, fontFamily: text }}>
        <div style={{ position: 'absolute', left: 0, bottom: 0, width: 1200, height: 14, display: 'flex', backgroundColor: c.screentone }} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', fontSize: 28, color: c.screentone }}>{clip(`${kicker}, ${count}`, 60)}</div>
            <div style={{ display: 'flex', fontFamily: display, fontSize: 28, color: c.summit }}>Peak Fiction</div>
          </div>
          <div style={{ display: 'flex', marginTop: 14, fontFamily: display, fontSize: size, lineHeight: 1.12, color: c.ink }}>{clip(title, shown.length === 0 ? 90 : 56)}</div>
        </div>
        {shown.length > 0 ? (
          <div style={{ display: 'flex' }}>
            {shown.map((picture, i) => (
              <div key={i} style={{ display: 'flex', position: 'relative', width: STRIP.width, height: STRIP.height, marginRight: i === shown.length - 1 ? 0 : STRIP.gap, borderRadius: 14, overflow: 'hidden', border: `2px solid ${c.line}` }}>
                <img src={picture} alt="" width={STRIP.width} height={STRIP.height} style={{ width: STRIP.width, height: STRIP.height, objectFit: 'cover' }} />
                <div style={{ position: 'absolute', left: 0, top: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderBottomRightRadius: 14, backgroundColor: c.screentone, color: c.bg, fontFamily: display, fontSize: 22 }}>{String(i + 1)}</div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    ),
    { ...CARD_SIZE, fonts: loaded },
  );
}
