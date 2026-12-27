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
  // Bluesky's butterfly, redrawn as an outline so it sits with the other icons.
  bluesky: [{ tag: 'path', d: 'M12 11c-1.2-2.2-3.6-5-6-6.2C4.3 4 3 4.6 3 6.4c0 1.3.4 4.3.8 5.3.6 1.7 2.4 2.3 4.2 2.1-2.6.5-4 1.8-2.3 4 2.4 2.8 5-.2 6.3-3.3 1.3 3.1 3.9 6.1 6.3 3.3 1.7-2.2.3-3.5-2.3-4 1.8.2 3.6-.4 4.2-2.1.4-1 .8-4 .8-5.3C21 4.6 19.7 4 18 4.8c-2.4 1.2-4.8 4-6 6.2z' }],
  x: [{ tag: 'path', d: 'M5 4l14 16M19 4L5 20' }],
  link: [{ tag: 'path', d: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1' }, { tag: 'path', d: 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1' }],
  copy: [{ tag: 'rect', x: 9, y: 9, width: 11, height: 11, rx: 2 }, { tag: 'path', d: 'M5 15V6a2 2 0 0 1 2-2h8' }],
  download: [{ tag: 'path', d: 'M12 4v11M8 11l4 4 4-4' }, { tag: 'path', d: 'M5 19h14' }],
  share: [{ tag: 'path', d: 'M12 15V4M8 8l4-4 4 4' }, { tag: 'path', d: 'M5 12v7h14v-7' }],
  import: [{ tag: 'path', d: 'M12 4v11M7 10l5 5 5-5' }, { tag: 'path', d: 'M5 20h14' }],
};
