import '../src/boot';

import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HabitProvider } from '../src/context/HabitContext';
import { RewardsProvider } from '../src/context/RewardsContext';
import { Header } from '../src/Header';
import { OverlayHost } from '../src/overlay';
import { c } from '../src/theme';

function Frame() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.gray50, paddingTop: insets.top }}>
      <OverlayHost>
        <Header />
        <Slot />
      </OverlayHost>
    </View>
  );
}

/** web: App.tsx (HabitProvider, RewardsProvider, Layout with Header, Routes). */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <HabitProvider>
        <RewardsProvider>
          <Frame />
        </RewardsProvider>
      </HabitProvider>
    </SafeAreaProvider>
  );
}
