import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '../src/auth';
import { installDeterminism } from '../src/determinism';
import { LocaleProvider } from '../src/i18n';

installDeterminism();

// Test builds (EXPO_PUBLIC_RWA_FRESH=1) switch screen transitions off, like the web driver switches animations off.
const animation = process.env.EXPO_PUBLIC_RWA_FRESH === '1' ? 'none' : 'default';

// app/layout.tsx + app/(browse)/[locale]/layout.tsx of the original: providers around every page.
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <LocaleProvider>
        <AuthProvider>
          <Stack screenOptions={{ headerShown: false, animation }} />
        </AuthProvider>
      </LocaleProvider>
    </SafeAreaProvider>
  );
}
