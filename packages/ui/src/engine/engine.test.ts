import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colors, sizes, t } from '@peakfiction/tokens';
import { styles as buttonStyles } from '../components/Button/Button.styles';
import { itemStyles } from '../components/AppNav/AppNav.styles';
import { declToCss, stylesToCss } from './css';
import { defineStyles, ruleMatches } from './defineStyles';
import { applyDecl, finalize } from './native';
import type { NativeStyle, Pending } from './native';
import type { ActiveBreakpoint, Rule } from './types';

const sample = defineStyles('Sample', {
  slots: { root: { padding: t.space[4], backgroundColor: t.color.surface }, label: { color: t.color.ink } },
  variants: { tone: { loud: { root: { backgroundColor: t.color.summit }, label: { color: t.color.onSummit } } } },
  compoundVariants: [{ when: { tone: 'loud' }, styles: { root: { opacity: 0.9 } } }],
  states: { pressed: { root: { opacity: 0.5 } }, disabled: { label: { color: t.color.inkFaint } } },
  media: { md: { slots: { root: { padding: t.space[6] } } }, lg: { variants: { tone: { loud: { root: { padding: t.space[7] } } } } } },
});

/** Resolve one slot the way the native hook does, without React. */
function resolveNative(rules: readonly Rule[], slot: string, sel: Record<string, string>, bp: ActiveBreakpoint, theme: 'dark' | 'light') {
  const style: NativeStyle = {};
  const pending: Pending = {};
  for (const r of rules) if (r.slot === slot && !r.state && ruleMatches(r, sel, bp)) applyDecl(style, pending, r.decl, theme);
  return finalize(style, pending);
}

test('rules come out in merge order: base, variants, compound, media, states', () => {
  const kinds = sample.rules.map((r) => (r.state ? 'state' : r.media ? 'media' : r.compound ? 'compound' : r.variant ? 'variant' : 'base'));
  const order = ['base', 'variant', 'compound', 'media', 'state'];
  const ranks = kinds.map((k) => order.indexOf(k));
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  assert.deepEqual(sample.rules.filter((r) => r.state).map((r) => r.state), ['pressed', 'disabled']);
});

test('web: tokens become custom properties, states become pseudo-classes, media become queries', () => {
  const css = stylesToCss(sample);
  assert.match(css, /\.Sample_root \{ padding: var\(--space-4\); background-color: var\(--surface\); \}/);
  assert.match(css, /\.Sample_root--tone-loud \{ background-color: var\(--summit\); \}/);
  assert.match(css, /\.Sample_root:active \{ opacity: 0\.5; \}/);
  assert.match(css, /\.Sample_root:is\(:disabled, \[aria-disabled="true"\]\) \.Sample_label \{ color: var\(--ink-faint\); \}/);
  assert.match(css, /@media \(min-width: 768px\) \{ \.Sample_root \{ padding: var\(--space-6\); \} \}/);
  assert.match(css, /@media \(min-width: 1024px\) \{ \.Sample_root--tone-loud \{ padding: var\(--space-7\); \} \}/);
  // Later rules win in the cascade, so file order must equal merge order.
  assert.ok(css.indexOf('.Sample_root--tone-loud {') < css.indexOf('@media (min-width: 768px)'));
  assert.ok(css.indexOf('@media (min-width: 1024px)') < css.indexOf('.Sample_root:active'));
});

test('native: the same definition resolves per theme and breakpoint', () => {
  assert.deepEqual(resolveNative(sample.rules, 'root', {}, 'base', 'dark'), { padding: 16, backgroundColor: colors.dark.surface });
  assert.deepEqual(resolveNative(sample.rules, 'root', {}, 'md', 'light'), { padding: 32, backgroundColor: colors.light.surface });
  assert.deepEqual(resolveNative(sample.rules, 'root', { tone: 'loud' }, 'lg', 'dark'), {
    padding: 48, backgroundColor: colors.dark.summit, opacity: 0.9,
  });
});

test('web font sizes are rem and flex follows React Native', () => {
  assert.deepEqual(declToCss({ fontSize: 14 }), [['font-size', '0.875rem']]);
  assert.deepEqual(declToCss({ flex: 1 }), [['flex', '1 1 0%']]);
  assert.deepEqual(declToCss({ transform: [{ scale: 0.97 }] }), [['transform', 'scale(0.97)']]);
});

test('native text: one font file per weight, line height keeps its ratio, logical props map to start and end', () => {
  const label = resolveNative(buttonStyles.rules, 'label', { variant: 'primary', size: 'md' }, 'base', 'light');
  assert.equal(label.fontFamily, 'Manrope_800ExtraBold');
  assert.equal(label.fontSize, 14);
  assert.equal(label.color, colors.light['on-summit']);
  assert.equal(label.lineHeight, 20);
  const root = resolveNative(buttonStyles.rules, 'root', { variant: 'primary', size: 'md' }, 'base', 'light');
  assert.equal(root.paddingHorizontal, sizes['space-4']);
  assert.equal(root.paddingInline, undefined);
});

test('parity: every authored property reaches both platforms, with the same token behind it', () => {
  for (const styles of [buttonStyles, itemStyles, sample]) {
    for (const rule of styles.rules) {
      const css = new Map(declToCss(rule.decl));
      const native: NativeStyle = {};
      const pending: Pending = {};
      applyDecl(native, pending, rule.decl, 'dark');
      finalize(native, pending);
      for (const [key, value] of Object.entries(rule.decl)) {
        const where = `${styles.name}.${rule.slot}.${key}`;
        if (typeof value === 'object' && value !== null && '$token' in value) {
          const cssValue = [...css.values()].find((v) => v === `var(--${value.$token})`);
          assert.ok(cssValue, `${where}: missing on web`);
          const expected = value.kind === 'color' ? colors.dark[value.$token] : value.kind === 'size' ? sizes[value.$token] : undefined;
          if (expected !== undefined) assert.ok(Object.values(native).includes(expected), `${where}: missing on native`);
        }
      }
      assert.ok(css.size > 0 && Object.keys(native).length > 0, `${styles.name}.${rule.slot}: empty on one platform`);
    }
  }
});

test('a state written for one variant only applies to it, and disabled still beats hover', () => {
  const css = stylesToCss(buttonStyles);
  assert.match(css, /@media \(hover: hover\) \{ \.Button_root--variant-secondary:hover \{ background-color: var\(--surface-raised\); \} \}/);
  assert.ok(css.indexOf('.Button_root--variant-secondary:hover') < css.indexOf('.Button_root:is(:disabled'));
  const hover = buttonStyles.rules.filter((r) => r.state === 'hovered');
  assert.ok(hover.length > 0 && hover.every((r) => r.variant));
});

test('desktop density: controls are touch sized below 1024px and pointer sized from it', () => {
  assert.equal(resolveNative(buttonStyles.rules, 'root', { variant: 'primary', size: 'md' }, 'base', 'dark').minHeight, sizes['touch-min']);
  assert.equal(resolveNative(buttonStyles.rules, 'root', { variant: 'primary', size: 'md' }, 'lg', 'dark').minHeight, sizes['control-compact']);
  assert.equal(resolveNative(buttonStyles.rules, 'root', { variant: 'primary', size: 'sm' }, 'lg', 'dark').minHeight, sizes['control-dense']);
});
