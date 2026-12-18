// Port of src/main.jsx and App.jsx: the store around one Stack of routes (routing.01, routing.09: no header, no transition).
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StoreProvider, loadSaved } from '../src/lib/store';
import { reseed } from '../src/determinism';
import { C } from '../src/theme';

// docs/rn-tree.md: the in-app tree source, in dev / gate builds only (Metro folds the condition away in production).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

/** pre-port.08: the page starts below the status bar; the app area is between the safe-area insets (stack.09). */
function Frame() {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  // determinism.02: restart the seeded sequence at every navigation (a no-op unless EXPO_PUBLIC_RWA_SEED is set)
  useEffect(() => reseed(), [path]);
  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: C.pageBg }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: C.pageBg } }} />
    </View>
  );
}

export default function RootLayout() {
  const [saved, setSaved] = useState<Awaited<ReturnType<typeof loadSaved>> | null>(null);
  useEffect(() => {
    loadSaved().then(setSaved);
  }, []);
  // determinism.06: nothing that depends on storage is drawn before it has loaded
  const root = (
    <SafeAreaProvider>
      {saved ? (
        <StoreProvider saved={saved}>
          <Frame />
        </StoreProvider>
      ) : null}
    </SafeAreaProvider>
  );
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{root}</RwaTree.RwaTreeRoot> : root;
}
