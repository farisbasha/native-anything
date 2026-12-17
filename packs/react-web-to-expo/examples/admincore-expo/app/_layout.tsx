// Port of src/main.tsx and App.tsx (ConfiguredApp): the providers and one Stack for the routes (routing.01, routing.09).
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandingProvider, useColors } from '../src/app/branding';
import { WorkspaceProvider, config, useProviders, useWorkspace } from '../src/app/context';
import { translate } from '../src/core/i18n';
import { Icon } from '../src/components/Icon';
import { W, font } from '../src/theme';

// docs/rn-tree.md: the in-app tree source, in dev / gate builds only (Metro folds the condition away in production).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;

/** pre-port.08: the web page starts below the status bar; the app area is between the safe-area insets. */
function Frame() {
  const insets = useSafeAreaInsets();
  const c = useColors();
  const { resolvedTheme } = useWorkspace();
  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: c.bg }}>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: c.bg } }} />
    </View>
  );
}

/** App.tsx ConfiguredApp: an invalid provider configuration is a fatal page, never a silent fallback. */
function Configured() {
  const providers = useProviders();
  if (providers === null) return null; // storage still loading (determinism.06)
  if (providers === 'failed')
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 }}>
        <Icon name="alertTriangle" size={32} color="#62626b" hidden />
        <Text style={{ ...font(23, 1.2), fontWeight: W[700], color: '#141414', textAlign: 'center' }}>
          {translate(config.locale, 'unsupported')}
        </Text>
        <Text style={{ ...font(14), color: '#62626b', textAlign: 'center' }}>{translate(config.locale, 'unsupportedDesc')}</Text>
      </View>
    );
  return (
    <WorkspaceProvider providers={providers}>
      <BrandingProvider>
        <Frame />
      </BrandingProvider>
    </WorkspaceProvider>
  );
}

export default function RootLayout() {
  const root = (
    <SafeAreaProvider>
      <Configured />
    </SafeAreaProvider>
  );
  return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{root}</RwaTree.RwaTreeRoot> : root;
}
