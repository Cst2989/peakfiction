import { BREAKPOINTS, STATES } from './types';
import type { ActiveBreakpoint, BreakpointName, Rule, Selection, SlotStyles, Styles, StylesInput, VariantsDef } from './types';

const pushSlots = (out: Rule[], styles: SlotStyles<string> | undefined, extra: Omit<Rule, 'slot' | 'decl'>) => {
  if (!styles) return;
  for (const [slot, decl] of Object.entries(styles)) {
    if (decl) out.push({ slot, decl, ...extra });
  }
};

/**
 * Flattens a styles definition into an ordered rule list.
 * Merge order, the same on web and native: base, variants, compound variants,
 * media (md then lg; base then variants inside each), states last (per state:
 * all variants, then one variant).
 */
export function defineStyles<const S extends string, const V extends VariantsDef<S> = {}>(
  name: string,
  input: StylesInput<S, V>,
): Styles<S, V> {
  if (!/^[A-Za-z][A-Za-z0-9]*$/.test(name)) throw new Error(`defineStyles: invalid name "${name}"`);
  const rules: Rule[] = [];
  pushSlots(rules, input.slots, {});
  for (const [vName, options] of Object.entries(input.variants ?? {})) {
    for (const [option, styles] of Object.entries(options)) pushSlots(rules, styles, { variant: [vName, option] });
  }
  (input.compoundVariants ?? []).forEach((c, index) => {
    const when: Record<string, string> = {};
    for (const [k, v] of Object.entries(c.when)) when[k] = String(v);
    pushSlots(rules, c.styles, { compound: { index, when } });
  });
  for (const bp of Object.keys(BREAKPOINTS) as BreakpointName[]) {
    const m = input.media?.[bp];
    if (!m) continue;
    pushSlots(rules, m.slots, { media: bp });
    for (const [vName, options] of Object.entries(m.variants ?? {})) {
      for (const [option, styles] of Object.entries(options ?? {})) {
        pushSlots(rules, styles as SlotStyles<string>, { media: bp, variant: [vName, option] });
      }
    }
  }
  // One state at a time, so a later state (disabled) always beats an earlier one (hovered),
  // whether it was written for every variant or for one.
  for (const state of STATES) {
    pushSlots(rules, input.states?.[state], { state });
    for (const [vName, options] of Object.entries(input.variantStates ?? {})) {
      for (const [option, byState] of Object.entries(options ?? {})) {
        pushSlots(rules, (byState as { [K in typeof state]?: SlotStyles<string> })[state], { state, variant: [vName, option] });
      }
    }
  }
  return { name, slots: Object.keys(input.slots) as S[], rules };
}

export const normalizeSelection = (sel: Selection<Record<string, Record<string, unknown>>> | undefined): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sel ?? {})) if (v !== undefined) out[k] = String(v);
  return out;
};

export const breakpointFor = (width: number): ActiveBreakpoint =>
  width >= BREAKPOINTS.lg ? 'lg' : width >= BREAKPOINTS.md ? 'md' : 'base';

const mediaActive = (media: BreakpointName, bp: ActiveBreakpoint) =>
  media === 'md' ? bp === 'md' || bp === 'lg' : bp === 'lg';

/** Does this rule apply for the given selection and breakpoint? States are handled by the caller. */
export function ruleMatches(rule: Rule, sel: Readonly<Record<string, string>>, bp: ActiveBreakpoint): boolean {
  if (rule.media && !mediaActive(rule.media, bp)) return false;
  if (rule.variant && sel[rule.variant[0]] !== rule.variant[1]) return false;
  if (rule.compound) {
    for (const [k, v] of Object.entries(rule.compound.when)) if (sel[k] !== v) return false;
  }
  return true;
}

// Class names. Deterministic, so the CSS file and the runtime always agree.
export const slotClass = (name: string, slot: string) => `${name}_${slot}`;
export const variantClass = (name: string, slot: string, v: readonly [string, string]) => `${name}_${slot}--${v[0]}-${v[1]}`;
export const compoundClass = (name: string, slot: string, index: number) => `${name}_${slot}--c${index}`;
