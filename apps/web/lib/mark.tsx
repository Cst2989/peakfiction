import { ImageResponse } from 'next/og';
import { colors } from '@peakfiction/tokens';

// The logo: a dark mountain with a yellow cap on the brand purple. The same numbers as
// packages/ui/src/primitives/logoShape.ts, repeated here because image routes cannot load the interface package.
const BOX = 800;
const MOUNTAIN = 'M135 605 L358 213 L448 368 L512 277 L665 605 Z';
const CAP = 'M358 213 L420 320 L390 295 L361 323 L330 295 L298 318 Z';

/**
 * Drawn here so every size, from the browser tab to a phone's home screen, comes from one shape.
 * `bleed` fills the whole square, for phones that cut their own corners.
 */
export function markImage(px: number, { bleed = false }: { bleed?: boolean } = {}): ImageResponse {
  const c = colors.dark;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', backgroundColor: c.summit, borderRadius: bleed ? 0 : px * 0.22 }}>
        <svg width={px} height={px} viewBox={`0 0 ${BOX} ${BOX}`}>
          <path d={MOUNTAIN} fill={c.bg} />
          <path d={CAP} fill={c.screentone} />
        </svg>
      </div>
    ),
    { width: px, height: px },
  );
}
