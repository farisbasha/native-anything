import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '../src/ui';

// Dev-only in-app tree source for the gate (docs/rn-tree.md): not in a production bundle.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

// An Expo app draws under the status bar, the web page starts below it: pad the root by the top inset (pre-port.08).
function Frame() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: C.gray900 }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: C.gray900 } }} />
    </View>
  );
}

export default function RootLayout() {
  const frame = <Frame />;
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{frame}</RwaTree.RwaTreeRoot> : frame;
}
