import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import type { ThemeId } from '@peakfiction/tokens';

/** What the person picked: follow the device, or force one theme. */
export type ThemeChoice = 'system' | ThemeId;
export const THEME_STORAGE_KEY = 'pf_theme';
export const themeBootScript = '';

type Value = { theme: ThemeId; choice: ThemeChoice; setChoice: (choice: ThemeChoice) => void };
const ThemeContext = createContext<Value | null>(null);

/**
 * Native: follows the device unless the person chose a theme, or `theme` forces one.
 * The app keeps the choice between launches: pass what it stored as `initialChoice`
 * and save what `onChoiceChange` reports.
 */
export function ThemeProvider({ children, theme, initialChoice = 'system', onChoiceChange }: { children: ReactNode; theme?: ThemeId; initialChoice?: ThemeChoice; onChoiceChange?: (choice: ThemeChoice) => void }) {
  const system: ThemeId = useColorScheme() === 'light' ? 'light' : 'dark';
  const [choice, setStored] = useState<ThemeChoice>(initialChoice);
  const setChoice = useCallback((next: ThemeChoice) => {
    setStored(next);
    onChoiceChange?.(next);
  }, [onChoiceChange]);
  const value = useMemo<Value>(() => ({ theme: theme ?? (choice === 'system' ? system : choice), choice, setChoice }), [theme, choice, system, setChoice]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeChoice(): { choice: ThemeChoice; setChoice: (choice: ThemeChoice) => void } {
  const value = useContext(ThemeContext);
  return { choice: value?.choice ?? 'system', setChoice: value?.setChoice ?? (() => {}) };
}

export function useThemeId(): ThemeId {
  return useContext(ThemeContext)?.theme ?? 'dark';
}
