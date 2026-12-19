// lib/features/habit/habit_detail_screen.dart
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heatmap } from '../../src/charts';
import { habitIconName } from '../../src/habit-icons';
import { Icon } from '../../src/icons';
import { weekdayLetter } from '../../src/format';
import { type Habit, useStore } from '../../src/store';
import { type Colors, useColors, withAlpha } from '../../src/theme';
import { Txt } from '../../src/type';
import { CheckCircle, SectionCard, StatTile } from '../../src/widgets';
import { defect } from '../../src/defect';

export default function HabitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [confirm, setConfirm] = useState(false);
  const habit = store.habits.find((h) => h.id === id);
  if (!habit) {
    return (
      <View style={{ flex: 1, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="bodyMedium" color={c.onSurface}>
          Habit not found
        </Txt>
      </View>
    );
  }
  const start = store.weekStart;
  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <View style={{ height: insets.top + 56, paddingTop: insets.top, flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface }}>
        <Pressable
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={{ width: 48, height: 48, marginLeft: 4, alignItems: 'center', justifyContent: 'center' }}
        >
          {/* BackButtonIcon (material/action_buttons.dart, 3.50.3): arrow_back_ios_new_rounded on iOS, arrow_back elsewhere */}
          <Icon name={Platform.OS === 'ios' ? 'arrow_back_ios_new_rounded' : 'arrow_back'} color={c.onSurface} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityLabel="Delete habit"
          onPress={() => setConfirm(true)}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="delete_outline_rounded" color={c.onSurfaceVariant} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}>
        <View
          accessible
          accessibilityLabel={`${habit.name}\nGoal: ${habit.goalDays === 7 ? 'every day' : `${habit.goalDays} days a week`}`}
          style={{ flexDirection: 'row', alignItems: 'center' }}
        >
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: withAlpha(habit.color, 0.16), alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={habitIconName[habit.icon]} size={30} color={habit.color} />
          </View>
          <View style={{ width: 16 }} />
          <View style={{ flex: 1, alignItems: 'flex-start' }}>
            <Txt v="headlineSmall" color={c.onSurface}>
              {habit.name}
            </Txt>
            <Txt v="bodyMedium" color={c.onSurfaceVariant}>
              {`Goal: ${habit.goalDays === 7 ? 'every day' : `${habit.goalDays} days a week`}`}
            </Txt>
          </View>
        </View>
        <View style={{ height: 20 }} />
        {/* Flutter's Row keeps its default crossAxisAlignment.center: a tile shorter than the tallest (a one-line label next to a
            wrapped one) is centred vertically, not stretched (habit_detail_screen.dart). */}
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <StatTile c={c} value={`${store.streak(habit)}`} label="Current streak" icon="local_fire_department_rounded" color={habit.color} />
          <StatTile c={c} value={`${defect('d8-best-streak') ? store.streak(habit) : defect('d12-best-streak-off-by-one') ? store.bestStreak(habit) - 1 : store.bestStreak(habit)}`} label="Best streak" icon="emoji_events_rounded" color={habit.color} />
          <StatTile c={c} value={`${Math.round(store.rate(habit) * 100)}%`} label="Last 30 days" icon="percent_rounded" color={habit.color} />
        </View>
        <View style={{ height: 14 }} />
        <SectionCard
          c={c}
          keepActions
          title={`This week: ${store.doneThisWeek(habit)} of ${habit.goalDays}`}
          label={`This week: ${store.doneThisWeek(habit)} of ${habit.goalDays}\n${Array.from({ length: 7 }, (_, i) => weekdayLetter(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))).join('\n')}`}
        >
          <WeekRow c={c} habit={habit} start={start} />
        </SectionCard>
        <View style={{ height: 14 }} />
        <SectionCard c={c} title={defect('d9-heatmap-title') ? 'Last 10 weeks' : 'Last 12 weeks'}>
          <Heatmap weeks={store.heatmap(12, habit)} color={habit.color} empty={c.surfaceContainerHighest} width={width - 76} />
        </SectionCard>
      </ScrollView>
      <ConfirmDelete
        c={c}
        visible={confirm}
        name={habit.name}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          store.removeHabit(habit);
          router.back();
        }}
      />
    </View>
  );
}

function WeekRow({ c, habit, start }: { c: Colors; habit: Habit; start: Date }) {
  const store = useStore();
  return (
    <View style={{ flexDirection: 'row' }}>
      {Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <Txt v="labelMedium" color={c.onSurfaceVariant} accessible={false}>
              {weekdayLetter(d)}
            </Txt>
            <CheckCircle c={c} checked={store.isDone(habit, d)} color={habit.color} enabled={!store.isFuture(d)} onPress={() => store.toggle(habit, d)} />
          </View>
        );
      })}
    </View>
  );
}

/** AlertDialog of the original: Material 3 dialog, radius 28, 24 dp padding, Cancel (text) and Delete (filled). */
function ConfirmDelete({ c, visible, name, onCancel, onConfirm }: { c: Colors; visible: boolean; name: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.32)', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <View style={{ backgroundColor: c.surfaceContainerHigh, borderRadius: 28, padding: 24, minWidth: 280, maxWidth: 560 }}>
          <Txt v="headlineSmall" color={c.onSurface}>
            Delete habit?
          </Txt>
          <View style={{ height: 16 }} />
          <Txt v="bodyMedium" color={c.onSurfaceVariant}>{`"${name}" and its history will be removed.`}</Txt>
          <View style={{ height: 24 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <Pressable onPress={onCancel} style={{ height: 40, paddingHorizontal: 12, justifyContent: 'center' }}>
              <Txt v="labelLarge" color={c.primary}>
                Cancel
              </Txt>
            </Pressable>
            <Pressable onPress={onConfirm} style={{ height: 52, minWidth: 64, paddingHorizontal: 24, borderRadius: 16, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Txt v="labelLarge" color={c.onPrimary}>
                Delete
              </Txt>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
