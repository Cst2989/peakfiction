import Svg, { Circle, G, Path } from 'react-native-svg';
import type { StyleProp } from '../../engine/types';
import { stylesOf } from '../../engine/useStyles.native';
import { ART_H, ART_W, artFor } from './art';

export type DrawingProps = { seed: string; dots: StyleProp; ridge: StyleProp };

const idle = { pressed: false, disabled: false, focused: false };
const flatten = (style: StyleProp): Record<string, unknown> => Object.assign({}, ...stylesOf(style, idle));

/** Native: the same drawing, colours read from the resolved styles. */
export function Drawing({ seed, dots, ridge }: DrawingProps) {
  const art = artFor(seed);
  const d = flatten(dots);
  const r = flatten(ridge);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="xMidYMid slice">
      <G fill={typeof d.color === 'string' ? d.color : undefined} opacity={typeof d.opacity === 'number' ? d.opacity : 1}>
        {art.dots.map((dot, i) => <Circle key={i} cx={dot.cx} cy={dot.cy} r={dot.r} />)}
      </G>
      <Path d={art.ridge} fill={typeof r.color === 'string' ? r.color : undefined} />
    </Svg>
  );
}
