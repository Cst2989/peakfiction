import { classNameOf } from '../../engine/useStyles';
import type { StyleProp } from '../../engine/types';
import { ART_H, ART_W, artFor } from './art';

export type DrawingProps = { seed: string; dots: StyleProp; ridge: StyleProp };

/** Web: each part is filled with the `color` of its style. */
export function Drawing({ seed, dots, ridge }: DrawingProps) {
  const art = artFor(seed);
  return (
    <svg className="pf-cover-art" viewBox={`0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g className={classNameOf('', dots)} fill="currentColor">
        {art.dots.map((d, i) => <circle key={i} cx={d.cx} cy={d.cy} r={d.r} />)}
      </g>
      <path d={art.ridge} className={classNameOf('', ridge)} fill="currentColor" />
    </svg>
  );
}
