import type { A11yProps } from './types';

/** Web: ARIA attributes. Pass `nativeSemantics` when the element already carries the role. */
export function a11yWeb(p: A11yProps, nativeSemantics = false): Record<string, string | boolean | undefined> {
  return {
    role: nativeSemantics || !p.role ? undefined : p.role,
    'aria-label': p.label,
    'aria-selected': p.selected,
    'aria-checked': p.checked,
    'aria-pressed': p.pressed,
    'aria-expanded': p.expanded,
    'aria-current': p.current ? 'page' : undefined,
    'aria-busy': p.busy,
    'aria-live': p.live,
    'aria-hidden': p.hidden ? true : undefined,
    'data-testid': p.testID,
  };
}

/** Native: React Native accepts ARIA-style props. `current` has no equivalent, so it maps to selected. */
export function a11yNative(p: A11yProps): Record<string, unknown> {
  const selected = p.selected ?? p.pressed ?? (p.current ? true : undefined);
  return {
    role: p.role,
    'aria-label': p.label,
    'aria-selected': selected,
    'aria-checked': p.checked,
    'aria-expanded': p.expanded,
    'aria-busy': p.busy,
    'aria-live': p.live,
    'aria-hidden': p.hidden,
    importantForAccessibility: p.hidden ? 'no-hide-descendants' : undefined,
    testID: p.testID,
  };
}
