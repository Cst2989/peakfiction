'use client';
import type { PictureProps } from './types';

/**
 * Web: an image that fills its parent and crops to fit. Decorative (the name is
 * always written next to it). The address is never sent as a referrer.
 */
export function Picture({ src, onFail }: PictureProps) {
  return <img className="pf-picture" src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} onError={onFail} />;
}
