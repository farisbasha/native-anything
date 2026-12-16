import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../src/theme';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function RootLayout() {
  const c = useColors();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  // A Flutter activity on Android 14 and older is not edge-to-edge at the bottom: the system keeps the navigation bar area opaque and
  // black below the app. An Expo app is always edge-to-edge, so it reserves that strip itself (from Android 15 both are edge-to-edge).
  const strip = Platform.OS === 'android' && Number(Platform.Version) < 35 ? insets.bottom : 0;
  return (
    <View style={{ flex: 1, backgroundColor: '#000000' }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.surface } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="habit/[id]" />
          <Stack.Screen name="new" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
        </Stack>
      </View>
      <View style={{ height: strip, backgroundColor: '#000000' }} />
    </View>
  );
}
