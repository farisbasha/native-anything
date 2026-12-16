import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

// Dev-only in-app tree source for the gate (docs/rn-tree.md): not in a production bundle.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

export default function RootLayout() {
  const frame = (
    <View style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
      <StatusBar style="dark" />
      <Slot />
    </View>
  );
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{frame}</RwaTree.RwaTreeRoot> : frame;
}
