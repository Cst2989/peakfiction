import { ImageResponse } from 'next/og';
import { colors } from '@peakfiction/tokens';
import { app } from './server';

// The picture a shared link shows on Bluesky and other sites. It is drawn from
// words only: cover art belongs to its publishers, so it is never pasted in.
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
