import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { reseed } from './src/determinism';
import { TopBar } from './src/components/TopBar';
import { DailyPracticePage } from './src/pages/DailyPracticePage';
import { HomePage } from './src/pages/HomePage';
import { MistakeReviewPage } from './src/pages/MistakeReviewPage';
import { SpecialPracticePage } from './src/pages/SpecialPracticePage';
import { base } from './src/theme';
import { initStorage } from './src/utils/storage';

type AppPage = 'home' | 'daily' | 'special' | 'mistakes';

function Shell() {
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState<AppPage>('home');
  const [ready, setReady] = useState(false);
  const go = (next: AppPage) => {
    reseed();
    setPage(next);
  };

  useEffect(() => {
    // EXPO_PUBLIC_RWA_FRESH=1 starts every launch with empty storage (test builds only).
    initStorage(process.env.EXPO_PUBLIC_RWA_FRESH === '1')
      .catch((e) => console.warn('storage unavailable, starting empty', e))
      .finally(() => setReady(true));
  }, []);

  if (!ready) return <View style={base.root} />;
  return (
    <View style={[base.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <ScrollView>
        <TopBar onHome={() => go('home')} />
        {page === 'home' ? (
          <HomePage
            onDaily={() => go('daily')}
            onSpecial={() => go('special')}
            onMistakes={() => go('mistakes')}
          />
        ) : null}
        {page === 'daily' ? <DailyPracticePage onExit={() => setPage('home')} /> : null}
        {page === 'special' ? <SpecialPracticePage onExit={() => setPage('home')} /> : null}
        {page === 'mistakes' ? <MistakeReviewPage onExit={() => setPage('home')} /> : null}
      </ScrollView>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}
