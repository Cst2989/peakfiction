import { JetBrainsMono_500Medium, JetBrainsMono_700Bold, JetBrainsMono_800ExtraBold } from '@expo-google-fonts/jetbrains-mono';
import { Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { Unbounded_600SemiBold, Unbounded_700Bold, Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded';
import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@peakfiction/tokens';
import { LinkProvider, THEME_STORAGE_KEY, ThemeProvider, useThemeId } from '@peakfiction/ui';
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
  return (
    <LinkProvider navigate={(href) => router.push(href as Href)}>
      <SessionProvider>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        {/* Screens outside the tabs would otherwise get the navigator's own light background. */}
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors[theme].bg } }} />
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
