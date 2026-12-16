import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { bold, card, H3, H1, muted, Page, T } from '../src/ui';

// Port of src/pages/HomePage.tsx. The three tiles are .card.tile links: padding 14, h3 (no margin) then a <p> with the
// default 16 px margins, which is why each tile is 114 dp high (138 with a two-line description).
const TILES: Array<[string, string, string, string]> = [
  ['/workouts', '📋 Workouts', 'Lists, forms, fetching data, routing', '📋 Workouts Lists, forms, fetching data, routing'],
  ['/records', '🏆 Records', 'Derived data, sorting, useMemo', '🏆 Records Derived data, sorting, useMemo'],
  ['/lessons', '🧪 Lessons', 'Interactive demos: state, lifecycle, refs, context, reducers…', '🧪 Lessons Interactive demos: state, lifecycle, refs, context, reducers…'],
];

export default function Home() {
  const router = useRouter();
  return (
    <Page>
      <H1>Gymlog</H1>
      <T style={{ marginTop: 16 }}>
        A small workout log built to <T style={bold}>learn React</T>. Log workouts, add exercises, and track your personal records. Then
        open the code and see how each screen works.
      </T>
      {TILES.map(([to, title, text, name], i) => (
        <Pressable
          key={to}
          accessibilityRole="link"
          accessibilityLabel={name}
          onPress={() => router.navigate(to as never)}
          style={[card, { marginTop: i === 0 ? 26 : 30 }]}
        >
          <H3>{title}</H3>
          <T style={[muted, { marginTop: 16, marginBottom: 16 }]}>{text}</T>
        </Pressable>
      ))}
    </Page>
  );
}
