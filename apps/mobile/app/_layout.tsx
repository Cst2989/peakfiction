import { JetBrainsMono_500Medium, JetBrainsMono_700Bold, JetBrainsMono_800ExtraBold } from '@expo-google-fonts/jetbrains-mono';
import { Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { Unbounded_600SemiBold, Unbounded_700Bold, Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded';
import { useFonts } from 'expo-font';
import { Stack, usePathname, useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@peakfiction/tokens';
import { AppShell, LinkProvider, MainNav, TABS, THEME_STORAGE_KEY, ThemeProvider, tabFor, useBreakpoint, useThemeId } from '@peakfiction/ui';
import type { ThemeChoice } from '@peakfiction/ui';
import { SessionProvider } from '../session';

// The theme a person picked in More, kept between launches. Not a secret; this is simply the storage the app already has.
function storedTheme(): ThemeChoice {
  try {
    const v = SecureStore.getItem(THEME_STORAGE_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}
function saveTheme(choice: ThemeChoice): void {
  const done = choice === 'system' ? SecureStore.deleteItemAsync(THEME_STORAGE_KEY) : SecureStore.setItemAsync(THEME_STORAGE_KEY, choice);
  done.catch(() => {});
}

function Screens() {
  const router = useRouter();
  const theme = useThemeId();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const topBar = useBreakpoint() === 'lg';
  // On Android the bottom menu would ride on top of the keyboard and leave a strip to type in, so
  // it steps aside while the keyboard is up. What takes its place is an empty block as tall as the
  // keyboard: the system reports the keyboard as part of the bottom inset, and without the block
  // the page would run on underneath the keys. An iPhone's keyboard covers the menu by itself.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  const back = (fallback: string) => (router.canGoBack() ? router.back() : router.replace(fallback as Href));
  return (
    <LinkProvider navigate={(href) => router.push(href as Href)} back={back}>
      <SessionProvider>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        {/* The menu sits outside the navigator, so it stays on every screen, not only the five it lists.
            The space under the clock is kept here too: content scrolls below it, never behind it. */}
        <View style={{ flex: 1, backgroundColor: colors[theme].bg, paddingTop: topBar ? 0 : insets.top }}>
          <AppShell
            nav={typing && !topBar ? <View style={{ height: insets.bottom }} /> : (
              <MainNav
                items={TABS}
                current={tabFor(pathname)}
                onSelect={(key) => router.navigate((TABS.find((tab) => tab.key === key)?.href ?? '/') as Href)}
                bottomInset={topBar ? 0 : insets.bottom}
                topInset={topBar ? insets.top : 0}
              />
            )}
          >
            {/* Screens outside the tabs would otherwise get the navigator's own light background. */}
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors[theme].bg } }} />
          </AppShell>
        </View>
      </SessionProvider>
    </LinkProvider>
  );
}

export default function RootLayout() {
  // The same font files the web app serves, one per weight.
  const [loaded] = useFonts({
    Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold,
    Unbounded_600SemiBold, Unbounded_700Bold, Unbounded_800ExtraBold,
    JetBrainsMono_500Medium, JetBrainsMono_700Bold, JetBrainsMono_800ExtraBold,
  });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider initialChoice={storedTheme()} onChoiceChange={saveTheme}>
        <Screens />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
