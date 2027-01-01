import Svg, { Path, Rect } from 'react-native-svg';
import { stylesOf, useInteraction } from '../engine/useStyles.native';
import { MARK } from './logoShape';
import type { StyleProp } from '../engine/types';

/** The logo as a small rounded square. Decorative: the name always stands next to it. */
export function Mark({ style }: { style?: StyleProp }) {
  const flat: Record<string, unknown> = Object.assign({}, ...stylesOf(style, useInteraction()));
  const size = typeof flat.width === 'number' ? flat.width : 32;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${MARK.box} ${MARK.box}`} accessible={false}>
      <Rect width={MARK.box} height={MARK.box} rx={MARK.corner} fill={MARK.ground} />
      <Path d={MARK.mountain} fill={MARK.rock} />
      <Path d={MARK.cap} fill={MARK.snow} />
    </Svg>
  );
}
