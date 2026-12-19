// main.jsx and App.jsx of the original: the providers, then the routes (one file per route, routing.01). The tree source
// (docs/rn-tree.md) wraps the app in gate builds only.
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
import { reseed } from '../src/determinism';
import { initStorage } from '../src/lib/storage';
import { APP } from '../src/lib/config';
import { ThemeProvider, useTheme } from '../src/ui/theme';
import { ToastProvider } from '../src/state/toast';
import { AuthProvider } from '../src/state/auth';
import { StoreProvider } from '../src/state/store';
import { PortalProvider } from '../src/ui/portal';
import { AreaCtx } from '../src/ui/area';

const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

/** The app area: below the status bar, above the navigation bar (pre-port.08), in the theme's page colour. */
function Frame() {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  const [area, setArea] = useState({ h: 0, w: 0 });
  const pathname = usePathname();
  // determinism.02: Math.random restarts at each navigation (the app's own draws use src/lib/random.ts, see there)
  useEffect(() => {
    reseed();
  }, [pathname]);
  return (
    <View style={{ flex: 1, backgroundColor: t.c.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1 }} onLayout={(e) => setArea({ h: e.nativeEvent.layout.height, w: e.nativeEvent.layout.width })}>
        <AreaCtx.Provider value={area}>
          <ToastProvider>
            <AuthProvider>
              <StoreProvider>
                <PortalProvider>
                  <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: t.c.bg } }} />
                </PortalProvider>
              </StoreProvider>
            </AuthProvider>
          </ToastProvider>
        </AreaCtx.Provider>
      </View>
    </View>
  );
}

export default function RootLayout() {
  const [fonts] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const [stored, setStored] = useState(false);
  useEffect(() => {
    initStorage().finally(() => setStored(true));
  }, []);
  const ready = fonts && stored;
  const root = (
    <SafeAreaProvider>
      {ready ? (
        <ThemeProvider defaultAccent={APP.accent}>
          <Frame />
        </ThemeProvider>
      ) : null}
    </SafeAreaProvider>
  );
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{root}</RwaTree.RwaTreeRoot> : root;
}
