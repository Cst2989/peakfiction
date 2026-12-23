import { classNameOf } from '../engine/useStyles';
import { ICONS } from './icons';
import type { IconProps } from './types';

export function Icon({ name, style, label }: IconProps) {
  return (
    <svg
      className={classNameOf('pf-icon', style)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {ICONS[name].map((s, i) =>
        s.tag === 'path' ? <path key={i} d={s.d} />
          : s.tag === 'rect' ? <rect key={i} x={s.x} y={s.y} width={s.width} height={s.height} rx={s.rx} />
            : <circle key={i} cx={s.cx} cy={s.cy} r={s.r} />,
      )}
    </svg>
  );
}
