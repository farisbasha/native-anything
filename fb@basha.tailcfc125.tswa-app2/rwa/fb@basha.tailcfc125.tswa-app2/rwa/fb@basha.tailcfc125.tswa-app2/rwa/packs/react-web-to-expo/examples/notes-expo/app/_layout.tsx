import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotesProvider } from '../src/notes';

// Test builds (EXPO_PUBLIC_RWA_FRESH=1) switch screen transitions off, like the web driver switches animations off.
const animation = process.env.EXPO_PUBLIC_RWA_FRESH === '1' ? 'none' : 'default';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <NotesProvider>
        <Stack screenOptions={{ headerShown: false, animation }} />
      </NotesProvider>
    </SafeAreaProvider>
  );
}
