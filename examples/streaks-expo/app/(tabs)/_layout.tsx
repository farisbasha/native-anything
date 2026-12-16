// lib/features/shell.dart: bottom NavigationBar with Today and Stats (the side rail for wide screens is not ported).
import { Tabs } from 'expo-router';
import { useColors } from '../../src/theme';
import { type Destination, NavigationBar } from '../../src/widgets';

const items: Destination[] = [
  { label: 'Today', icon: 'check_circle_outline_rounded', selected: 'check_circle_rounded' },
  { label: 'Stats', icon: 'insights_outlined', selected: 'insights_rounded' },
];

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.surface } }}
      tabBar={({ state, navigateToTab }) => (
        <NavigationBar
          c={c}
          items={items}
          index={state.index}
          onSelect={(i) => navigateToTab(state.routes[i].key)}
        />
      )}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="stats" />
    </Tabs>
  );
}
