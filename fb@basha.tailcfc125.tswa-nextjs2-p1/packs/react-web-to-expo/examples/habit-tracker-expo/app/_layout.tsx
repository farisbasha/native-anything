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

// Dev-only in-app tree source for the gate (docs/rn-tree.md). Metro folds `__DEV__` to false in a production
// bundle, so the module is not in a shipped build.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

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
  const frame = (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <HabitProvider>
        <RewardsProvider>
          <Frame />
        </RewardsProvider>
      </HabitProvider>
    </SafeAreaProvider>
  );
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{frame}</RwaTree.RwaTreeRoot> : frame;
}
