import { compoundClass, normalizeSelection, slotClass, variantClass } from './defineStyles';
import type { Selection, StyleProp, StyleRef, Styles, VariantsDef } from './types';

type WebRef = StyleRef & { readonly className: string };
const cache = new WeakMap<object, Map<string, Record<string, StyleRef>>>();

/**
 * Web: returns class names from the static stylesheet. No hooks and no runtime
 * styling, so it is safe in Server Components. Media queries and interaction
 * states live in the CSS.
 */
export function useStyles<S extends string, V extends VariantsDef<S>>(
  styles: Styles<S, V>,
  selection?: Selection<V>,
): { readonly [K in S]: StyleRef } {
  const sel = normalizeSelection(selection as Selection<Record<string, Record<string, unknown>>>);
  const key = JSON.stringify(sel);
  let perStyles = cache.get(styles);
  if (!perStyles) cache.set(styles, (perStyles = new Map()));
  let result = perStyles.get(key);
  if (!result) {
    const classes: Record<string, Set<string>> = {};
    for (const slot of styles.slots) classes[slot] = new Set([slotClass(styles.name, slot)]);
    // The root carries every selected variant, so state selectors can key off it.
    for (const [k, v] of Object.entries(sel)) classes.root?.add(variantClass(styles.name, 'root', [k, v]));
    for (const rule of styles.rules) {
      const set = (classes[rule.slot] ??= new Set([slotClass(styles.name, rule.slot)]));
      if (rule.variant && sel[rule.variant[0]] === rule.variant[1]) set.add(variantClass(styles.name, rule.slot, rule.variant));
      if (rule.compound && Object.entries(rule.compound.when).every(([k, v]) => sel[k] === v)) {
        set.add(compoundClass(styles.name, rule.slot, rule.compound.index));
      }
    }
    result = {};
    for (const [slot, set] of Object.entries(classes)) {
      const ref: WebRef = { $$pfStyle: true, className: [...set].join(' ') };
      result[slot] = ref;
    }
    perStyles.set(key, result);
  }
  return result as { readonly [K in S]: StyleRef };
}

/** Web primitives only. */
export function classNameOf(base: string, style: StyleProp): string {
  const list = Array.isArray(style) ? style : [style];
  let out = base;
  for (const s of list) if (s) out += ` ${(s as WebRef).className}`;
  return out;
}
