import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { type Exercise, exercisesOf, formatDate, totalVolume, volume, WORKOUTS } from '../../src/data';
import { base, bold, Button, C, card, Field, H1, H3, kg, muted, Page, T } from '../../src/ui';

// Port of src/pages/WorkoutDetailPage.tsx + components/ExerciseCard.tsx + ExerciseForm.tsx.
// In the original the card's two buttons are squeezed by flex-shrink (min-content): "✓ Done" wraps onto two lines, so the
// action column is 111 dp wide (66 + 6 + 39) and the text column gets the rest (197 dp). React Native has no min-content
// minimum, so the widths are set.
function ExerciseCard({ e }: { e: Exercise }) {
  const done = e.completed;
  return (
    <View
      style={[
        card,
        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
        done ? { borderLeftWidth: 4, borderLeftColor: C.success } : null,
      ]}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 4 }}>
          <T style={bold}>{e.name}</T>
          <Text
            style={{
              fontSize: 12,
              lineHeight: 18,
              color: C.muted,
              backgroundColor: C.border,
              paddingVertical: 1,
              paddingHorizontal: 6,
              borderRadius: 99,
              overflow: 'hidden',
            }}
          >
            {e.muscleGroup}
          </Text>
        </View>
        <T style={muted}>
          {e.sets} × {e.reps} {e.weightKg > 0 ? `@ ${kg(e.weightKg)}` : '(body weight)'}
          {volume(e) > 0 ? ` · volume ${kg(volume(e))}` : ''}
        </T>
      </View>
      <View style={{ flexDirection: 'row', columnGap: 6, flexShrink: 0, alignItems: 'stretch' }}>
        <Button label={done ? '✓ Done' : 'Mark done'} style={{ width: 66 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Delete ${e.name}`}
          style={{ width: 39, borderRadius: 8, borderWidth: 1, borderColor: C.danger, alignItems: 'center', justifyContent: 'center' }}
        >
          {/* the "✕" glyph of the original, drawn: a Text here would be a second text next to the button's own name */}
          <View style={{ width: 11, height: 11, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', width: 14, height: 1.6, backgroundColor: C.danger, transform: [{ rotate: '45deg' }] }} />
            <View style={{ position: 'absolute', width: 14, height: 1.6, backgroundColor: C.danger, transform: [{ rotate: '-45deg' }] }} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

export default function WorkoutDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const w = WORKOUTS.find((x) => x.id === Number(id));
  if (!w) return null;
  const list = exercisesOf(w.id);
  const doneCount = list.filter((e) => e.completed).length;
  return (
    <Page>
      <Pressable accessibilityRole="link" accessibilityLabel="← All workouts" onPress={() => router.navigate('/workouts')} style={{ alignSelf: 'flex-start' }}>
        <T style={muted}>← All workouts</T>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 8, rowGap: 8 }}>
        <H1 bottom={12}>{w.name}</H1>
        <Button label="Delete workout" kind="danger" style={{ backgroundColor: 'transparent' }} />
      </View>
      <T style={[muted, { marginTop: 16 }]}>
        {formatDate(w.date)} · {doneCount}/{list.length} done · total volume <T style={muted}>{kg(totalVolume(w.id))}</T>
      </T>
      {w.notes ? <T style={{ marginTop: 16 }}>📝 {w.notes}</T> : null}
      <View style={{ marginTop: 16, rowGap: 10 }}>
        {list.map((e) => (
          <ExerciseCard key={e.id} e={e} />
        ))}
      </View>
      <View style={[card, { marginTop: 10, rowGap: 10 }]}>
        <H3>Add exercise</H3>
        <Field label="Exercise" placeholder="Squat" />
        <Field label="Muscle group" placeholder="CHEST" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 8 }}>
          <View style={{ width: 90 }}>
            <Field label="Sets" placeholder="3" />
          </View>
          <View style={{ width: 90 }}>
            <Field label="Reps" placeholder="10" />
          </View>
          <View style={{ width: 120 }}>
            <Field label="Weight (kg)" placeholder="0" />
          </View>
        </View>
        <Button label="Add exercise" />
      </View>
    </Page>
  );
}
