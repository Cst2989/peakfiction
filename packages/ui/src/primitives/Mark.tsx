import { classNameOf } from '../engine/useStyles';
import { MARK } from './logoShape';
import type { StyleProp } from '../engine/types';

/** The logo as a small rounded square. Decorative: the name always stands next to it. */
export function Mark({ style }: { style?: StyleProp }) {
  return (
    <svg className={classNameOf('pf-icon', style)} viewBox={`0 0 ${MARK.box} ${MARK.box}`} stroke="none" aria-hidden>
      <rect width={MARK.box} height={MARK.box} rx={MARK.corner} fill={MARK.ground} />
      <path d={MARK.mountain} fill={MARK.rock} />
      <path d={MARK.cap} fill={MARK.snow} />
    </svg>
  );
}
