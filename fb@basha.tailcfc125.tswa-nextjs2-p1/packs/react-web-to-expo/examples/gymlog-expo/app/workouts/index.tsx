import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { exercisesOf, formatDate, totalVolume, WORKOUTS } from '../../src/data';
import { bold, Button, card, Field, H1, H3, kg, muted, Page, T } from '../../src/ui';

// Port of src/pages/WorkoutsPage.tsx + components/WorkoutForm.tsx. Static data (the mock API of the original, no delay).
export default function Workouts() {
  const router = useRouter();
  const list = [...WORKOUTS].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Page>
      <H1 bottom={0}>Workouts</H1>
      <View style={[card, { marginTop: 12, rowGap: 10 }]}>
        <H3>New workout</H3>
        <Field label="Name" placeholder="Leg day" />
        <Field label="Date" hint="(empty = today)" placeholder="mm/dd/yyyy" height={39} name="Date (empty = today)" />
        <Field label="Notes" placeholder="Optional" />
        <Button label="Add workout" />
      </View>
      <View style={{ marginTop: 10, rowGap: 10 }}>
        {list.map((w) => {
          const n = exercisesOf(w.id).length;
          const date = ` · ${formatDate(w.date)}`;
          const vol = kg(totalVolume(w.id));
          return (
            <Pressable
              key={w.id}
              accessibilityRole="link"
              accessibilityLabel={`${w.name}${date} ${n} exercises · ${vol}`}
              onPress={() => router.navigate(`/workouts/${w.id}` as never)}
              style={[card, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 4, rowGap: 8 }]}
            >
              <T style={{ flexShrink: 1 }}>
                <T style={bold}>{w.name}</T>
                <T style={muted}>{date}</T>
              </T>
              <T style={muted}>
                {n} exercises · <T style={muted}>{vol}</T>
              </T>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
        <Button label="← Newer" style={{ opacity: 0.5 }} />
        <T style={muted}>Page 1 of 1</T>
        <Button label="Older →" style={{ opacity: 0.5 }} />
      </View>
    </Page>
  );
}
