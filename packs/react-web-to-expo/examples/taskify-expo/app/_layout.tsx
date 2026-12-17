import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SidebarOverlay, ToastContainer } from '../src/components/layout';
import { reseed } from '../src/determinism';
import { usePalette } from '../src/theme';
import { PortalHost } from '../src/ui';

// Dev-only in-app tree source for the gate (snippets/rwa-rn-tree.ts header): not in a production bundle.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

/**
 * AppLayout: `div.flex.h-screen` holding, in DOM order, the mobile sidebar overlay (when open), `main` with the route, and the
 * toasts. The root is padded by the top and bottom insets (pre-port.08): the web page starts below the status bar and ends
 * above the navigation bar. Overlays are absolute inside the inner view, so they do not reach under the bars.
 */
function Frame() {
  const insets = useSafeAreaInsets();
  const p = usePalette();
  const pathname = usePathname();
  // determinism.02: restart the seeded sequence at every navigation.
  useEffect(() => {
    reseed();
  }, [pathname]);
  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: p.page }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        <SidebarOverlay />
        <Stack
          screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: p.page } }}
        />
        <PortalHost />
        <ToastContainer />
      </View>
    </View>
  );
}

export default function RootLayout() {
  const frame = <Frame />;
  return RwaTree ? (
    <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{frame}</RwaTree.RwaTreeRoot>
  ) : (
    frame
  );
}
