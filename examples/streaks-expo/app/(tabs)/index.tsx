// lib/features/today/today_screen.dart
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProgressRing } from '../../src/charts';
import { Icon } from '../../src/icons';
import { dateLong, days, sameDay, weekdayLetter } from '../../src/format';
import { type Habit, useStore } from '../../src/store';
import { type Colors, useColors, withAlpha } from '../../src/theme';
import { Txt } from '../../src/type';
import { shift, within } from '../../src/fx';
import { A11yLabel, Card, CheckCircle, ExtendedFab, LargeAppBar } from '../../src/widgets';
import { habitIconName } from '../../src/habit-icons';
import { defect } from '../../src/defect';

export default function TodayScreen() {
  const store = useStore();
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<Date | null>(null);
  const day = selected ?? store.today;
  const isToday = sameDay(day, store.today);
  const habits = defect('d2-habit-name') ? store.habits.map((h, i) => (i === 0 ? { ...h, name: 'Drink tea' } : h)) : store.habits;

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 96 }}>
        <LargeAppBar c={c} top={insets.top} title={isToday ? 'Today' : dateLong(day)} />
        <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
          <Summary c={c} day={day} />
        </View>
        <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}>
          <WeekStrip c={c} selected={day} onSelect={setSelected} />
        </View>
        {habits.length === 0 ? (
          <View style={{ alignItems: 'center', paddingTop: 80 }}>
            <Txt v="bodyMedium" color={c.onSurface}>
              No habits yet. Tap "New habit".
            </Txt>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 20, gap: defect('d3-tile-gap') ? 6 : 10 }}>
            {habits.map((h) => (
              <HabitTile key={h.id} c={c} habit={h} day={day} />
            ))}
          </View>
        )}
      </ScrollView>
      <View style={{ position: 'absolute', right: 16, bottom: 16 }}>
        <ExtendedFab c={c} icon={defect('d5-fab-icon') ? undefined : 'add_rounded'} label="New habit" onPress={() => router.push('/new')} />
      </View>
    </View>
  );
}

function Summary({ c, day }: { c: Colors; day: Date }) {
  const store = useStore();
  const done = store.countOn(day);
  const total = store.habits.length;
  const progress = store.progressOn(day);
  const percent = Math.round(progress * 100) + (defect('d1-summary-percent') ? 20 : 0);
  const message =
    total === 0
      ? 'Add your first habit to get started.'
      : progress === 1
        ? 'All done. Great work!'
        : progress >= 0.5
          ? 'More than halfway there.'
          : progress > 0
            ? 'Good start. Keep going.'
            : 'A small step counts. Start with one.';
  return (
    <Card c={c} color={c.primaryContainer} label={`${percent}%\n${done} of ${total} done\n${message}`} style={{ padding: 20, flexDirection: 'row', alignItems: 'center', transform: [{ translateX: shift([20]) }] }}>
      <View style={{ transform: [{ translateX: within([20], [20]) }] }}>
      <ProgressRing progress={progress} color={c.primary} track={c.surfaceContainerHighest} size={92}>
        <Txt v="titleMedium" color={c.onPrimaryContainer} weight="800" style={{ transform: [{ translateY: -2 * NUDGE }] }}>
          {`${percent}%`}
        </Txt>
      </ProgressRing>
      </View>
      <View style={{ width: 20 }} />
      <View style={{ flex: 1, alignItems: 'flex-start', transform: [{ translateX: within([20], [20 + 92 + 20]) }] }}>
        <Txt v="titleLarge" color={c.onPrimaryContainer} weight="800" style={{ transform: [{ translateX: -NUDGE }, { translateY: -2 * NUDGE }] }}>
          {`${done} of ${total} done`}
        </Txt>
        <View style={{ height: 4 }} />
        <Txt v="bodyMedium" color={c.onPrimaryContainer} style={{ transform: [{ translateX: -NUDGE }, { translateY: NUDGE }] }}>
          {message}
        </Txt>
      </View>
    </Card>
  );
}

function WeekStrip({ c, selected, onSelect }: { c: Colors; selected: Date; onSelect: (d: Date) => void }) {
  const store = useStore();
  const start = store.weekStart;
  return (
    <View style={{ flexDirection: 'row' }}>
      {Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const future = store.isFuture(d);
        const isSelected = !defect('d4-week-selection') && sameDay(d, selected);
        return (
          <View key={i} style={{ flex: 1, paddingHorizontal: 3 }}>
            <Pressable
              accessibilityLabel={`${weekdayLetter(d)}\n${d.getDate()}`}
              disabled={future}
              onPress={() => onSelect(d)}
              style={{
                paddingVertical: 10,
                borderRadius: 16,
                alignItems: 'center',
                backgroundColor: isSelected ? c.primary : c.surfaceContainerLow,
              }}
            >
              <Txt v="labelMedium" color={isSelected ? c.onPrimary : c.onSurfaceVariant}>
                {weekdayLetter(d)}
              </Txt>
              <View style={{ height: 4 }} />
              <Txt v="titleSmall" weight="800" color={isSelected ? c.onPrimary : future ? c.outline : c.onSurface} style={{ transform: [{ translateY: NUDGE }] }}>
                {`${d.getDate()}`}
              </Txt>
              <View style={{ height: 6 }} />
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: !future && store.progressOn(d) >= 1 ? (isSelected ? c.onPrimary : c.primary) : 'transparent',
                }}
              />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

// Measured on the Android emulator (proof run 4): this screen's tile content sits 1 px right and below Flutter's. See MAPPING.md.
// Android only: a hand nudge is not a rule, so iOS has none.
const NUDGE = Platform.OS === 'android' ? 1 / 2.625 : 0;

function HabitTile({ c, habit, day }: { c: Colors; habit: Habit; day: Date }) {
  const store = useStore();
  const router = useRouter();
  const done = store.isDone(habit, day);
  const streak = store.streak(habit);
  const streakText = streak > 0 ? `${days(streak)} streak` : 'No streak yet';
  return (
    <Card c={c} style={{ transform: [{ translateX: shift([20]) }] }}>
      {/* iOS: Flutter's InkWell node holds the CheckCircle node, so the bridge makes it a container (the tile's label first, then the
          switch; see A11yLabel). An accessible Pressable would hide the switch. */}
      <Pressable
        {...(Platform.OS === 'ios' ? { accessible: false } : { accessibilityLabel: `${habit.name}\n${streakText}` })}
        onPress={() => router.push(`/habit/${habit.id}`)}
        style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingTop: 12, paddingRight: 8, paddingBottom: 12, borderRadius: 20, transform: [{ translateY: -NUDGE }] }}
      >
        {Platform.OS === 'ios' && <A11yLabel label={`${habit.name}\n${streakText}`} role="button" onActivate={() => router.push(`/habit/${habit.id}`)} />}
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: withAlpha(habit.color, 0.16), alignItems: 'center', justifyContent: 'center', transform: [{ translateX: within([20], [14]) }] }}>
          <Icon name={habitIconName[habit.icon]} color={habit.color} />
        </View>
        <View style={{ width: 14 }} />
        <View style={{ flex: 1, alignItems: 'flex-start', transform: [{ translateX: within([20], [14 + 48 + 14]) }] }}>
          <Txt v="titleMedium" color={done ? c.onSurfaceVariant : c.onSurface} strike={done ? c.onSurface : undefined} numberOfLines={1} accessible={false}>
            {habit.name}
          </Txt>
          <View style={{ height: 2 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ transform: [{ translateY: 2 * NUDGE }] }}>
              <Icon name="local_fire_department_rounded" size={16} color={streak > 0 ? c.primary : c.outline} />
            </View>
            <View style={{ width: 4 }} />
            <Txt v="bodySmall" color={c.onSurfaceVariant} style={{ transform: [{ translateX: within([20, 14 + 48 + 14], [16 + 4], true) - 2 * NUDGE }, { translateY: NUDGE }] }} accessible={false}>
              {streakText}
            </Txt>
          </View>
        </View>
        <CheckCircle c={c} checked={done} color={habit.color} enabled={!store.isFuture(day)} onPress={() => store.toggle(habit, day)} />
      </Pressable>
    </Card>
  );
}
