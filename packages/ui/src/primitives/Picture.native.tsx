import { Image } from 'react-native';
import type { PictureProps } from './types';

const fill = { width: '100%', height: '100%' } as const;

/** Native: an image that fills its parent and crops to fit. Hidden from screen readers. */
export function Picture({ src, onFail }: PictureProps) {
  return <Image source={{ uri: src }} style={fill} resizeMode="cover" onError={onFail} accessible={false} accessibilityElementsHidden importantForAccessibility="no" />;
}
