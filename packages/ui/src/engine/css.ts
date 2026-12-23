import { textStyles } from '@peakfiction/tokens';
import type { TokenRef } from '@peakfiction/tokens';
import { BREAKPOINTS } from './types';
import type { Rule, StateName, StyleDecl, Styles, VariantsDef } from './types';
import { compoundClass, slotClass, variantClass } from './defineStyles';

const UNITLESS = new Set(['flexGrow', 'flexShrink', 'opacity', 'zIndex', 'aspectRatio', 'fontWeight']);
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const isRef = (v: unknown): v is TokenRef => typeof v === 'object' && v !== null && '$token' in v;
const rem = (px: number) => `${px / 16}rem`;

/** One StyleDecl to CSS declarations, in authoring order. */
export function declToCss(decl: StyleDecl): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(decl)) {
    if (value === undefined) continue;
    if (key === 'textStyle') {
      const ts = textStyles[value as keyof typeof textStyles];
      out.push(['font-family', `var(--font-${ts.family})`]);
      out.push(['font-size', rem(ts.fontSize)]);
      out.push(['line-height', String(ts.lineHeight / ts.fontSize)]);
      out.push(['font-weight', String(ts.fontWeight)]);
      out.push(['letter-spacing', ts.letterSpacingEm === 0 ? 'normal' : `${ts.letterSpacingEm}em`]);
    } else if (key === 'fontSize') {
      out.push(['font-size', rem(value as number)]);
    } else if (key === 'flex') {
      out.push(['flex', `${value as number} 1 0%`]);
    } else if (key === 'transform') {
      out.push(['transform', (value as ReadonlyArray<{ scale?: number; rotate?: string }>).map((t) => (t.rotate !== undefined ? `rotate(${t.rotate})` : `scale(${t.scale})`)).join(' ') || 'none']);
    } else if (isRef(value)) {
      out.push([kebab(key), `var(--${value.$token})`]);
    } else if (typeof value === 'number') {
      out.push([kebab(key), UNITLESS.has(key) ? String(value) : `${value}px`]);
    } else {
      out.push([kebab(key), String(value)]);
    }
  }
  return out;
}

const STATE_SELECTOR: Record<StateName, string> = {
  hovered: ':hover',
  focusVisible: ':focus-visible',
  pressed: ':active',
  disabled: ':is(:disabled, [aria-disabled="true"])',
};

function selectorFor(name: string, rule: Rule): string {
  const target = rule.variant
    ? `.${variantClass(name, rule.slot, rule.variant)}`
    : rule.compound
      ? `.${compoundClass(name, rule.slot, rule.compound.index)}`
      : `.${slotClass(name, rule.slot)}`;
  if (!rule.state) return target;
  // States belong to the root. The root always carries its variant classes.
  const rootClass = rule.variant ? variantClass(name, 'root', rule.variant) : slotClass(name, 'root');
  const root = `.${rootClass}${STATE_SELECTOR[rule.state]}`;
  return rule.slot === 'root' ? root : `${root} .${slotClass(name, rule.slot)}`;
}

/** The CSS for one component, rules in merge order. */
export function stylesToCss<S extends string, V extends VariantsDef<S>>(styles: Styles<S, V>): string {
  const lines: string[] = [`/* ${styles.name} */`];
  for (const rule of styles.rules) {
    const body = declToCss(rule.decl).map(([p, v]) => `${p}: ${v};`).join(' ');
    if (!body) continue;
    let css = `${selectorFor(styles.name, rule)} { ${body} }`;
    if (rule.state === 'hovered') css = `@media (hover: hover) { ${css} }`;
    if (rule.media) css = `@media (min-width: ${BREAKPOINTS[rule.media]}px) { ${css} }`;
    lines.push(css);
  }
  return lines.join('\n');
}
