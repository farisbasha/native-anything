// Port of src/main.jsx and App.jsx: the providers and one Stack for the routes (routing.01 to routing.03). Every screen
// draws the Layout itself (src/components/Shell.tsx) because the header scrolls with the page in the original.
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider } from '../src/store';
import { ToastProvider } from '../src/toast';

// docs/rn-tree.md: the in-app tree source, in dev / gate builds only (Metro folds the condition away in production).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

export default function RootLayout() {
  const root = (
    <StoreProvider>
      <ToastProvider>
        <StatusBar style="dark" />
        {/* routing.09: no header, no transition (the web driver turns animations off) */}
        <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
      </ToastProvider>
    </StoreProvider>
  );
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{root}</RwaTree.RwaTreeRoot> : root;
}
