import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@peakfiction/tokens';
import { MainNav, TABS, useBreakpoint, useThemeId } from '@peakfiction/ui';
import type { TabKey } from '@peakfiction/ui';

// Route file name for each tab key.
const routeFor = (key: TabKey) => (key === 'home' ? 'index' : key);
const keyFor = (route: string): TabKey => (route === 'index' ? 'home' : (route as TabKey));

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const theme = useThemeId();
  const topBar = useBreakpoint() === 'lg';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: topBar ? 'top' : 'bottom',
        sceneStyle: { backgroundColor: colors[theme].bg },
      }}
      tabBar={({ state, navigateToTab }) => (
        <MainNav
          items={TABS}
          current={keyFor(state.routes[state.index]?.name ?? 'index')}
          onSelect={(key) => {
            const route = state.routes.find((r) => r.name === routeFor(key as TabKey));
            if (route) navigateToTab(route.key);
          }}
          bottomInset={topBar ? 0 : insets.bottom}
          topInset={topBar ? insets.top : 0}
        />
      )}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.key} name={routeFor(tab.key)} options={{ title: tab.label }} />
      ))}
    </Tabs>
  );
}
