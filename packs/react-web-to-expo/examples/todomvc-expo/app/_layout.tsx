import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Dev-only in-app tree source for the gate (docs/rn-tree.md): not in a production bundle.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

// The web page starts below the browser's top edge; an Expo app draws edge to edge, under the status bar. The page's
// own (0, 0) is the top of the safe area, so the root is padded by the top inset (the fourth sample missed this: every
// item sat one status bar height too high).
function Frame() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: '#f5f5f5' }}>
      <StatusBar style="dark" />
      <Slot />
    </View>
  );
}

export default function RootLayout() {
  const frame = <Frame />;
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{frame}</RwaTree.RwaTreeRoot> : frame;
}
