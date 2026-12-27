import { ImageResponse } from 'next/og';
import { colors } from '@peakfiction/tokens';

/**
 * The site's mark: a peak on the brand purple. Drawn here so every size, from the browser tab
 * to a phone's home screen, comes from one shape.
 * `bleed` fills the whole square, for phones that cut their own corners.
 */
export function markImage(px: number, { bleed = false }: { bleed?: boolean } = {}): ImageResponse {
  const c = colors.light;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: c.summit, borderRadius: bleed ? 0 : px * 0.22 }}>
        <svg width={px * 0.68} height={px * 0.68} viewBox="0 0 100 100">
          <path d="M6 84 L42 20 L60 52 L70 38 L94 84 Z" fill={c['on-summit']} />
        </svg>
      </div>
    ),
    { width: px, height: px },
  );
}
