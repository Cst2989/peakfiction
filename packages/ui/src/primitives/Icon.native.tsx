import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '@peakfiction/tokens';
import { useThemeId } from '../engine/theme';
import { stylesOf, useInteraction } from '../engine/useStyles.native';
import { ICONS } from './icons';
import type { IconProps } from './types';

export function Icon({ name, style, label }: IconProps) {
  const theme = useThemeId();
  const flat: Record<string, unknown> = Object.assign({}, ...stylesOf(style, useInteraction()));
  const color = typeof flat.color === 'string' ? flat.color : colors[theme].ink;
  const width = typeof flat.width === 'number' ? flat.width : 24;
  const height = typeof flat.height === 'number' ? flat.height : 24;
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={Boolean(label)}
      accessibilityLabel={label}
      accessibilityRole={label ? 'image' : undefined}
    >
      {ICONS[name].map((s, i) =>
        s.tag === 'path' ? <Path key={i} d={s.d} />
          : s.tag === 'rect' ? <Rect key={i} x={s.x} y={s.y} width={s.width} height={s.height} rx={s.rx} />
            : <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} />,
      )}
    </Svg>
  );
}
