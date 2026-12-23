import type { ColorRef, ShadowRef, SizeRef, TextStyleName } from '@peakfiction/tokens';

/** A length: px number, a size token, or a percentage. */
export type Len = number | SizeRef | `${number}%`;
export type Color = ColorRef | 'transparent';

/**
 * The only style properties components may use. Everything here works the same
 * on web and on React Native. Anything else is a compile error on purpose.
 */
export type StyleDecl = {
  display?: 'flex' | 'none';
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  alignItems?: 'stretch' | 'flex-start' | 'flex-end' | 'center' | 'baseline';
  alignSelf?: 'auto' | 'stretch' | 'flex-start' | 'flex-end' | 'center';
  justifyContent?: 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around';
  flexWrap?: 'wrap' | 'nowrap';
  /** React Native meaning: flex: 1 is grow 1, shrink 1, basis 0. */
  flex?: number;
  flexGrow?: number;
  flexShrink?: number;
  flexBasis?: Len | 'auto';
  gap?: Len;

  width?: Len | 'auto';
  height?: Len | 'auto';
  minWidth?: Len;
  minHeight?: Len;
  maxWidth?: Len;
  maxHeight?: Len;
  aspectRatio?: number;

  padding?: Len;
  paddingInline?: Len;
  paddingBlock?: Len;
  paddingTop?: Len;
  paddingBottom?: Len;
  paddingInlineStart?: Len;
  paddingInlineEnd?: Len;

  margin?: Len | 'auto';
  marginInline?: Len | 'auto';
  marginBlock?: Len | 'auto';
  marginTop?: Len | 'auto';
  marginBottom?: Len | 'auto';
  marginInlineStart?: Len | 'auto';
  marginInlineEnd?: Len | 'auto';

  position?: 'relative' | 'absolute';
  top?: Len | 'auto';
  bottom?: Len | 'auto';
  insetInlineStart?: Len;
  insetInlineEnd?: Len;
  zIndex?: number;

  borderWidth?: number | SizeRef;
  borderTopWidth?: number | SizeRef;
  borderBottomWidth?: number | SizeRef;
  borderInlineStartWidth?: number | SizeRef;
  borderInlineEndWidth?: number | SizeRef;
  borderColor?: Color;
  borderRadius?: Len;

  backgroundColor?: Color;
  opacity?: number;
  overflow?: 'visible' | 'hidden';
  boxShadow?: ShadowRef;
  transform?: ReadonlyArray<{ scale: number } | { rotate: `${number}deg` }>;

  // Text. Also read by Icon for its stroke colour.
  color?: ColorRef;
  textStyle?: TextStyleName;
  /** Overrides on top of textStyle. Prefer adding a text style token instead. */
  fontSize?: number;
  fontWeight?: 500 | 600 | 700 | 800;
  textAlign?: 'start' | 'center' | 'end';
  textTransform?: 'none' | 'uppercase';
};

export const STATES = ['hovered', 'focusVisible', 'pressed', 'disabled'] as const;
export type StateName = (typeof STATES)[number];

export const BREAKPOINTS = { md: 768, lg: 1024 } as const;
export type BreakpointName = keyof typeof BREAKPOINTS;
export type ActiveBreakpoint = 'base' | BreakpointName;

export type SlotStyles<S extends string> = { readonly [K in S]?: StyleDecl };
export type VariantsDef<S extends string> = {
  readonly [variant: string]: { readonly [option: string]: SlotStyles<S> };
};
export type Selection<V> = { readonly [K in keyof V]?: keyof V[K] | boolean };

export type StylesInput<S extends string, V extends VariantsDef<S>> = {
  readonly slots: { readonly [K in S]: StyleDecl };
  readonly variants?: V;
  readonly compoundVariants?: ReadonlyArray<{ readonly when: Selection<V>; readonly styles: SlotStyles<S> }>;
  /** Interaction states of the `root` slot. Applied by the engine and Pressable, never by components. */
  readonly states?: { readonly [K in StateName]?: SlotStyles<S> };
  /** Interaction states that only apply to one variant option, such as the hover of a secondary button. */
  readonly variantStates?: {
    readonly [VK in keyof V]?: { readonly [O in keyof V[VK]]?: { readonly [K in StateName]?: SlotStyles<S> } };
  };
  readonly media?: {
    readonly [K in BreakpointName]?: { readonly slots?: SlotStyles<S>; readonly variants?: { readonly [VK in keyof V]?: { readonly [O in keyof V[VK]]?: SlotStyles<S> } } };
  };
};

/** One flattened rule. The list order is the merge order on every platform. */
export type Rule = {
  readonly slot: string;
  readonly decl: StyleDecl;
  readonly variant?: readonly [name: string, option: string];
  readonly compound?: { readonly index: number; readonly when: Readonly<Record<string, string>> };
  readonly media?: BreakpointName;
  readonly state?: StateName;
};

export type Styles<S extends string, V extends VariantsDef<S>> = {
  readonly name: string;
  readonly slots: readonly S[];
  readonly rules: readonly Rule[];
  /** Type carrier only. */
  readonly __v?: V;
};

/** Opaque handle to a resolved style. Only primitives can read it. */
export interface StyleRef {
  readonly $$pfStyle: true;
}
export type StyleProp = StyleRef | undefined | null | false | ReadonlyArray<StyleRef | undefined | null | false>;
