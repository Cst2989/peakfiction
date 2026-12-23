import { colors, shadows, sizes, textStyles } from '@peakfiction/tokens';
import type { FontFamilyName, ThemeId, TokenRef } from '@peakfiction/tokens';
import type { StyleDecl } from './types';

/** React Native needs one font file per weight. Names match the loaded font keys. */
const FONT_FILES: Record<'sans' | 'display' | 'mono', Record<number, string>> = {
  sans: { 500: 'Manrope_500Medium', 600: 'Manrope_600SemiBold', 700: 'Manrope_700Bold', 800: 'Manrope_800ExtraBold' },
  display: { 600: 'Unbounded_600SemiBold', 700: 'Unbounded_700Bold', 800: 'Unbounded_800ExtraBold' },
  mono: { 500: 'JetBrainsMono_500Medium', 700: 'JetBrainsMono_700Bold', 800: 'JetBrainsMono_800ExtraBold' },
};
const baseFamily = (family: FontFamilyName): 'sans' | 'display' | 'mono' =>
  family === 'display' || family === 'mono' ? family : 'sans';

export function nativeFont(family: FontFamilyName, weight: number): string {
  const files = FONT_FILES[baseFamily(family)];
  return files[weight] ?? files[700] ?? 'Manrope_500Medium';
}

const RENAME: Record<string, string> = {
  paddingInline: 'paddingHorizontal',
  paddingBlock: 'paddingVertical',
  paddingInlineStart: 'paddingStart',
  paddingInlineEnd: 'paddingEnd',
  marginInline: 'marginHorizontal',
  marginBlock: 'marginVertical',
  marginInlineStart: 'marginStart',
  marginInlineEnd: 'marginEnd',
  insetInlineStart: 'start',
  insetInlineEnd: 'end',
  borderInlineStartWidth: 'borderStartWidth',
  borderInlineEndWidth: 'borderEndWidth',
};
const isRef = (v: unknown): v is TokenRef => typeof v === 'object' && v !== null && '$token' in v;

export type NativeStyle = Record<string, unknown>;
/** Text props kept aside until all rules are merged, then turned into a font file name. */
export type Pending = { family?: FontFamilyName; weight?: number; letterSpacingEm?: number };

/** Merges one StyleDecl into `into` for the given theme. */
export function applyDecl(into: NativeStyle, pending: Pending, decl: StyleDecl, theme: ThemeId): void {
  for (const [key, value] of Object.entries(decl)) {
    if (value === undefined) continue;
    if (key === 'textStyle') {
      const ts = textStyles[value as keyof typeof textStyles];
      pending.family = ts.family;
      pending.weight = ts.fontWeight;
      pending.letterSpacingEm = ts.letterSpacingEm;
      into.fontSize = ts.fontSize;
      into.lineHeight = ts.lineHeight;
    } else if (key === 'fontWeight') {
      pending.weight = value as number;
    } else if (key === 'fontSize') {
      // Keep the text style's line-height ratio when only the size is overridden.
      const prevSize = into.fontSize as number | undefined;
      const prevLine = into.lineHeight as number | undefined;
      if (prevSize && prevLine) into.lineHeight = Math.round((prevLine / prevSize) * (value as number) * 100) / 100;
      into.fontSize = value;
    } else if (key === 'textAlign') {
      into.textAlign = value === 'start' ? 'left' : value === 'end' ? 'right' : value;
    } else if (isRef(value)) {
      const name = RENAME[key] ?? key;
      if (value.kind === 'color') into[name] = colors[theme][value.$token];
      else if (value.kind === 'size') into[name] = sizes[value.$token];
      else into[name] = shadows[theme][value.$token];
    } else {
      into[RENAME[key] ?? key] = value;
    }
  }
}

export function finalize(style: NativeStyle, pending: Pending): NativeStyle {
  if (pending.family !== undefined || pending.weight !== undefined) {
    style.fontFamily = nativeFont(pending.family ?? 'sans', pending.weight ?? 500);
  }
  if (pending.letterSpacingEm !== undefined && typeof style.fontSize === 'number') {
    style.letterSpacing = pending.letterSpacingEm * style.fontSize;
  }
  return style;
}
