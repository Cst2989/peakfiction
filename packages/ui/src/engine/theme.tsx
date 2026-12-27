'use client';
import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { ThemeId } from '@peakfiction/tokens';
import { THEME_STORAGE_KEY } from './keys';

export { THEME_STORAGE_KEY };

/** What the person picked: follow the device, or force one theme. */
export type ThemeChoice = 'system' | ThemeId;

const isChoice = (v: unknown): v is ThemeChoice => v === 'system' || v === 'light' || v === 'dark';
const listeners = new Set<() => void>();

function read(): ThemeChoice {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isChoice(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

function apply(choice: ThemeChoice): void {
  // With no attribute the stylesheet follows the device setting.
  if (choice === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = choice;
}

function write(choice: ThemeChoice): void {
  try {
    if (choice === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Private windows can refuse storage. The choice still holds for this visit.
  }
  apply(choice);
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab changed it.
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      apply(read());
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Runs before the page paints, so a stored choice never flashes the other theme.
 * Put it in a <script> in <head>.
 */
export const themeBootScript = `try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

/**
 * Web: themes are pure CSS. `data-theme` on <html> picks one; with no attribute
 * the stylesheet follows the system setting. So there is nothing to provide.
 */
export function ThemeProvider({ children }: { children: ReactNode; theme?: ThemeId; initialChoice?: ThemeChoice; onChoiceChange?: (choice: ThemeChoice) => void }) {
  return <>{children}</>;
}

export function useThemeChoice(): { choice: ThemeChoice; setChoice: (choice: ThemeChoice) => void } {
  // The server cannot know the stored choice, so it renders "system" and the browser corrects it.
  const choice = useSyncExternalStore(subscribe, read, () => 'system' as const);
  return { choice, setChoice: write };
}

export function useThemeId(): ThemeId {
  throw new Error('useThemeId is native only. On web the theme lives in CSS.');
}
