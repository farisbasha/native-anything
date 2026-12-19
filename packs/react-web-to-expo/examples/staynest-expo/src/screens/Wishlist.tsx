// pages/Wishlist.jsx of the original: the saved stays as hotel cards, or the empty state.
import { router } from 'expo-router';
import { View } from 'react-native';
import { useStore } from '../state/store';
import { inr } from '../lib/storage';
import type { Hotel } from '../lib/data';
import HotelCard from './HotelCard';
import { Page } from './Layout';
import { Btn, Empty, PageHead } from '../ui/kit';
import { useTheme } from '../ui/theme';

export default function Wishlist() {
  const t = useTheme();
  const { wish, byId } = useStore();
  const list = wish.map(byId).filter(Boolean) as Hotel[];
  const cheapest = [...list].sort((a, b) => a.price - b.price)[0];
  return (
    <Page>
      <PageHead
        title="Wishlist ❤️"
        sub={`${list.length} saved stay${list.length !== 1 ? 's' : ''}${cheapest ? ` · best value: ${cheapest.name} at ${inr(cheapest.price)}/night` : ''}`}
      />
      {list.length ? (
        // .grid.cards: one column at this width (auto-fill, minmax(260px, 1fr)), gap var(--gap)
        <View style={{ gap: t.gap }}>
          {list.map((h) => (
            <HotelCard key={h.id} h={h} />
          ))}
        </View>
      ) : (
        <Empty
          icon="💔"
          title="Nothing saved yet"
          text="Tap the heart on any stay to keep it here."
          action={<Btn label="Find stays" kind="primary" link style={{ alignSelf: 'center' }} onPress={() => router.navigate('/')} />}
        />
      )}
    </Page>
  );
}
