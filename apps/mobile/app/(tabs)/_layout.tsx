import { Tabs } from 'expo-router';
import { colors } from '@peakfiction/tokens';
import { TABS, useThemeId } from '@peakfiction/ui';
import type { TabKey } from '@peakfiction/ui';

// Route file name for each tab key.
const routeFor = (key: TabKey) => (key === 'home' ? 'index' : key);

/** The five main screens. Their menu is drawn by the root layout, so it also shows on the screens outside this group. */
export default function TabsLayout() {
  const theme = useThemeId();
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors[theme].bg } }} tabBar={() => null}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.key} name={routeFor(tab.key)} options={{ title: tab.label }} />
      ))}
    </Tabs>
  );
}
