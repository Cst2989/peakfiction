import type { IconName } from './types';

export type IconShape =
  | { tag: 'path'; d: string }
  | { tag: 'rect'; x: number; y: number; width: number; height: number; rx: number }
  | { tag: 'circle'; cx: number; cy: number; r: number };

/** 24px grid, 2px stroke, round caps and joins. Shapes come from the design system. */
export const ICONS: Record<IconName, readonly IconShape[]> = {
  home: [{ tag: 'path', d: 'M3 11l9-7 9 7' }, { tag: 'path', d: 'M5 10v10h14V10' }],
  library: [
    { tag: 'rect', x: 4, y: 3, width: 5, height: 18, rx: 1 },
    { tag: 'rect', x: 11, y: 3, width: 5, height: 18, rx: 1 },
    { tag: 'path', d: 'M18 4l3 16' },
  ],
  discover: [{ tag: 'path', d: 'M3 20l6-11 4 6 3-4 5 9z' }],
  search: [{ tag: 'circle', cx: 11, cy: 11, r: 7 }, { tag: 'path', d: 'M20 20l-4-4' }],
  more: [{ tag: 'circle', cx: 5, cy: 12, r: 1.5 }, { tag: 'circle', cx: 12, cy: 12, r: 1.5 }, { tag: 'circle', cx: 19, cy: 12, r: 1.5 }],
  plus: [{ tag: 'path', d: 'M12 5v14M5 12h14' }],
  minus: [{ tag: 'path', d: 'M5 12h14' }],
  close: [{ tag: 'path', d: 'M6 6l12 12M18 6L6 18' }],
  check: [{ tag: 'path', d: 'M5 12l5 5 9-10' }],
  peak: [{ tag: 'path', d: 'M12 4l9 16H3z' }],
  import: [{ tag: 'path', d: 'M12 4v11M7 10l5 5 5-5' }, { tag: 'path', d: 'M5 20h14' }],
};
