import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

/** web: Layout.tsx `main` (`mx-auto max-w-5xl px-4 py-6`) with the page's `space-y-6`. */
export const Screen = ({ children }: { children: ReactNode }) => (
  <ScrollView
    keyboardShouldPersistTaps="handled"
    contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 24, gap: 24 }}
  >
    {children}
  </ScrollView>
);
