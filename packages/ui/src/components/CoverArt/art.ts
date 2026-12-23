/**
 * Placeholder cover art, drawn from the title so every title gets its own and
 * both platforms draw the same one. A screentone sky (halftone dots that grow
 * towards one corner) over a mountain ridge. 40 x 60 units, always 2:3.
 */
export const ART_W = 40;
export const ART_H = 60;

export type Dot = { cx: number; cy: number; r: number };
/** Which of the six brand colourings a cover gets. */
export const TONES = ['dusk', 'noon', 'night', 'ember', 'summit', 'gold'] as const;
export type Tone = (typeof TONES)[number];
export type Art = { dots: Dot[]; ridge: string; tone: Tone };

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const cache = new Map<string, Art>();

export function artFor(seed: string): Art {
  const hit = cache.get(seed);
  if (hit) return hit;
  const h = hash(seed);
  // Where the dots are biggest: one of the two top corners, or the top middle.
  const originX = [0, ART_W / 2, ART_W][h % 3] ?? 0;
  const peakX = 10 + ((h >>> 4) % 21); // 10..30
  const peakY = 24 + ((h >>> 9) % 11); // 24..34
  const shoulder = 5 + ((h >>> 13) % 5); // 5..9
  const dots: Dot[] = [];
  const step = 5;
  for (let row = 0; row * step < ART_H; row++) {
    for (let col = 0; col * step < ART_W; col++) {
      // Every other row is shifted, like real screentone.
      const cx = col * step + (row % 2 ? step : step / 2);
      const cy = row * step + step / 2;
      const dist = Math.hypot(cx - originX, cy) / 52;
      const r = Math.round((2.1 * (1 - dist)) * 100) / 100;
      if (r >= 0.35) dots.push({ cx, cy, r });
    }
  }
  const side = h % 2 ? 1 : -1;
  const ridge =
    `M-1 ${ART_H + 1} L-1 ${peakY + 18} L${peakX - shoulder * 2} ${peakY + 9} L${peakX} ${peakY}` +
    ` L${peakX + shoulder} ${peakY + 8 + side} L${peakX + shoulder + 4} ${peakY + 5} L${ART_W + 1} ${peakY + 16}` +
    ` L${ART_W + 1} ${ART_H + 1} Z`;
  const art = { dots, ridge, tone: TONES[(h >>> 17) % TONES.length] ?? 'dusk' };
  cache.set(seed, art);
  return art;
}
