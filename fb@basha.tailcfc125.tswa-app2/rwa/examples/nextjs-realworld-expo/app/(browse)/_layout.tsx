import { Slot } from 'expo-router';
import React from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Footer, Header } from '../../src/components/Chrome';

// The <body> of the original: 8 px margin, Header, the page, Footer, all in one scrolling document.
export default function BrowseLayout() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: '#fff' }}
      contentContainerStyle={{
        paddingTop: insets.top + 8,
        paddingBottom: insets.bottom + 8,
        paddingHorizontal: 8,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <Header />
      <Slot />
      <Footer />
    </ScrollView>
  );
}
