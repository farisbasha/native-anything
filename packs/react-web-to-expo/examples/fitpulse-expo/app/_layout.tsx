// Port of src/main.jsx and App.jsx: the providers in the web's order (Theme > Toast > Auth > Store) and one Stack for the
// routes (routing.01, routing.09: no header, no transition animation).
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { APP } from '../src/lib/config';
import { preloadStorage } from '../src/lib/storage';
import { ThemeProvider, useT } from '../src/lib/theme';
import { ToastProvider } from '../src/lib/toast';
import { AuthProvider } from '../src/lib/auth';
import { StoreProvider } from '../src/lib/store';
import { reseed } from '../src/determinism';
import { ReloadCtx } from '../src/lib/reload';

// docs/rn-tree.md: the in-app tree source, in dev / gate builds only (Metro folds the condition away in production).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

/** pre-port.08: the web page starts below the status bar; the app area is between the safe-area insets. */
function Frame() {
  const [generation, setGeneration] = useState(0);
  const insets = useSafeAreaInsets();
  const t = useT();
  const path = usePathname();
  // determinism.02: restart the seeded sequence at every navigation (test builds only; a no-op otherwise)
  useEffect(() => reseed(), [path]);
  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: t.bg }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <ReloadCtx.Provider value={() => setGeneration((g) => g + 1)}>
        <ToastProvider>
          <AuthProvider key={generation}>
            <StoreProvider>
              <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: t.bg } }} />
            </StoreProvider>
          </AuthProvider>
        </ToastProvider>
      </ReloadCtx.Provider>
    </View>
  );
}

export default function RootLayout() {
  // index.html loads Plus Jakarta Sans 400 to 800 from Google Fonts; the port bundles the same faces.
  const [fonts] = useFonts({ PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  const [stored, setStored] = useState(false);
  useEffect(() => {
    preloadStorage().finally(() => setStored(true));
  }, []);
  // determinism.06: nothing that depends on storage is drawn before it has loaded
  const root = (
    <SafeAreaProvider>
      {fonts && stored ? (
        <ThemeProvider defaultAccent={APP.accent}>
          <Frame />
        </ThemeProvider>
      ) : null}
    </SafeAreaProvider>
  );
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{root}</RwaTree.RwaTreeRoot> : root;
}
