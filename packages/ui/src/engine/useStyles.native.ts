import { createContext, useContext } from 'react';
import { useWindowDimensions } from 'react-native';
import type { ThemeId } from '@peakfiction/tokens';
import { breakpointFor, normalizeSelection, ruleMatches } from './defineStyles';
import { applyDecl, finalize } from './native';
import type { NativeStyle, Pending } from './native';
import { useThemeId } from './theme';
import { STATES } from './types';
import type { Selection, StateName, StyleProp, StyleRef, Styles, VariantsDef } from './types';

type NativeRef = StyleRef & {
  readonly base: NativeStyle;
  readonly states: { readonly [K in StateName]?: NativeStyle };
};
const cache = new WeakMap<object, Map<string, Record<string, StyleRef>>>();

/** Native: resolves tokens for the active theme and breakpoint into style objects. Cached. */
export function useStyles<S extends string, V extends VariantsDef<S>>(
  styles: Styles<S, V>,
  selection?: Selection<V>,
): { readonly [K in S]: StyleRef } {
  const theme: ThemeId = useThemeId();
  const bp = breakpointFor(useWindowDimensions().width);
  const sel = normalizeSelection(selection as Selection<Record<string, Record<string, unknown>>>);
  const key = `${theme}|${bp}|${JSON.stringify(sel)}`;
  let perStyles = cache.get(styles);
  if (!perStyles) cache.set(styles, (perStyles = new Map()));
  let result = perStyles.get(key);
  if (!result) {
    result = {};
    for (const slot of styles.slots) {
      const matching = styles.rules.filter((r) => r.slot === slot && ruleMatches(r, sel, bp));
      const base: NativeStyle = {};
      const basePending: Pending = {};
      for (const r of matching) if (!r.state) applyDecl(base, basePending, r.decl, theme);
      const states: { [K in StateName]?: NativeStyle } = {};
      for (const state of STATES) {
        const rules = matching.filter((r) => r.state === state);
        if (rules.length === 0) continue;
        // A state style carries the base text props so font and spacing still resolve.
        const s: NativeStyle = {};
        const p: Pending = { ...basePending };
        if (typeof base.fontSize === 'number') s.fontSize = base.fontSize;
        for (const r of rules) applyDecl(s, p, r.decl, theme);
        states[state] = finalize(s, p);
      }
      const ref: NativeRef = { $$pfStyle: true, base: finalize(base, basePending), states };
      result[slot] = ref;
    }
    perStyles.set(key, result);
  }
  return result as { readonly [K in S]: StyleRef };
}

/** Interaction state of the nearest Pressable, so child slots can follow it. */
export type Interaction = { readonly pressed: boolean; readonly disabled: boolean; readonly focused: boolean };
const idle: Interaction = { pressed: false, disabled: false, focused: false };
export const InteractionContext = createContext<Interaction>(idle);
export const useInteraction = (): Interaction => useContext(InteractionContext);

/** Native primitives only: style list for the given interaction state, in merge order. */
export function stylesOf(style: StyleProp, i: Interaction): NativeStyle[] {
  const list = Array.isArray(style) ? style : [style];
  const out: NativeStyle[] = [];
  for (const s of list) {
    if (!s) continue;
    const ref = s as NativeRef;
    out.push(ref.base);
    if (i.focused && ref.states.focusVisible) out.push(ref.states.focusVisible);
    if (i.pressed && ref.states.pressed) out.push(ref.states.pressed);
    if (i.disabled && ref.states.disabled) out.push(ref.states.disabled);
  }
  return out;
}
