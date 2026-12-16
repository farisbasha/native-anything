import { Link, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { StreakBadge } from '../../src/HabitCard';
import { useHabits } from '../../src/hooks/useHabits';
import { Screen } from '../../src/Screen';
import { c, ts } from '../../src/theme';
import { Badge, Card, CategoryBadge, CheckinButton, StatCard } from '../../src/ui';
import { formatDate, getToday } from '../../src/utils/dateUtils';
import { calculateAdherenceRate, calculateWeeklyStreak, completionsInWeek, effectiveTarget, frequencyLabel, frequencyLabelShort, isDaily } from '../../src/utils/frequency';
import { calculateTotalCompletions } from '../../src/utils/statsCalculator';
import { calculateCurrentStreak, calculateLongestStreak } from '../../src/utils/streakCalculator';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** web: pages/HabitDetail.tsx at `/habit/:id`. Journal, edit and delete (below the first screen) are not ported. */
export default function HabitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { habits, loading, logsForHabit, isCompletedOn, toggleCompletion } = useHabits();
  const habit = habits.find((h) => h.id === id);
  if (loading || !habit) return <Screen><View /></Screen>;
  const logs = logsForHabit(habit.id);
  const daily = isDaily(habit);
  const target = effectiveTarget(habit);
  const dayStreak = calculateCurrentStreak(logs);
  const dayLongest = calculateLongestStreak(logs);
  const weekStreak = calculateWeeklyStreak(logs, target);
  return (
    <Screen>
      <Link href="/" asChild>
        <Pressable accessibilityRole="link" accessibilityLabel="← Dashboard" style={{ alignSelf: 'flex-start' }}>
          <Text style={[ts.sm, { color: c.indigo600 }]}>← Dashboard</Text>
        </Pressable>
      </Link>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <View style={{ gap: 8, flexShrink: 1 }}>
          <Text accessibilityRole="header" style={[ts.xxl, { fontWeight: '700', color: c.gray900 }]}>{habit.name}</Text>
          {habit.description ? <Text style={[ts.sm, { color: c.gray500 }]}>{habit.description}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <CategoryBadge category={habit.category} />
            {!daily ? <Badge bgColor={c.gray100} fgColor={c.gray600}>{frequencyLabelShort(target)}</Badge> : null}
            <StreakBadge current={daily ? dayStreak : weekStreak} unit={daily ? 'day' : 'week'} />
          </View>
        </View>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <CheckinButton size={48} completed={isCompletedOn(habit.id, getToday())} onToggle={() => void toggleCompletion(habit.id)} />
          <Text style={[ts.xs, { color: c.gray400 }]}>Today</Text>
        </View>
      </View>
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {daily ? (
            <>
              <StatCard style={{ flex: 1 }} label="Current streak" value={`${dayStreak} days`} />
              <StatCard style={{ flex: 1 }} label="Longest streak" value={`${dayLongest} days`} />
            </>
          ) : (
            <>
              <StatCard style={{ flex: 1 }} label="This week" value={`${completionsInWeek(logs)} / ${target}`} hint={frequencyLabel(target)} />
              <StatCard style={{ flex: 1 }} label="Week streak" value={`${weekStreak} wk`} />
            </>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <StatCard style={{ flex: 1 }} label="Total check-ins" value={calculateTotalCompletions(logs)} />
          <StatCard style={{ flex: 1 }} label="30-day adherence" value={`${calculateAdherenceRate(logs, 30, target)}%`} />
        </View>
      </View>
      <Card>
        <Text accessibilityRole="header" style={[ts.sm, { fontWeight: '600', color: c.gray800, marginBottom: 12 }]}>Calendar</Text>
        <Calendar habitId={habit.id} />
      </Card>
      <Card>
        <Text accessibilityRole="header" style={[ts.sm, { fontWeight: '600', color: c.gray800, marginBottom: 12 }]}>Last 30 days</Text>
        <Image accessible source={require('../../src/assets/chart.png')} style={{ width: '100%', height: 240 }} />
      </Card>
    </Screen>
  );
}

/** web: checkin/HabitCalendar.tsx. */
function Calendar({ habitId }: { habitId: string }) {
  const { isCompletedOn, toggleCompletion } = useHabits();
  const now = new Date();
  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const today = getToday();
  const cells = useMemo(() => {
    const first = new Date(view.year, view.month, 1);
    const days = new Date(view.year, view.month + 1, 0).getDate();
    const out: (string | null)[] = Array.from({ length: first.getDay() }, () => null);
    for (let d = 1; d <= days; d++) out.push(formatDate(new Date(view.year, view.month, d)));
    while (out.length % 7) out.push(null);
    return out;
  }, [view]);
  const shift = (delta: number) =>
    setView((v) => {
      const m = v.month + delta;
      return { year: v.year + Math.floor(m / 12), month: ((m % 12) + 12) % 12 };
    });
  const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Text accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => shift(-1)} style={[ts.base, { color: c.gray500, padding: 6 }]}>
          ‹
        </Text>
        <Text style={[ts.sm, { fontWeight: '600', color: c.gray800 }]}>{`${MONTHS[view.month]} ${view.year}`}</Text>
        <Text accessibilityRole="button" accessibilityLabel="Next month" onPress={() => shift(1)} style={[ts.base, { color: c.gray500, padding: 6 }]}>
          ›
        </Text>
      </View>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {WEEKDAYS.map((d, i) => (
            <Text key={i} style={[ts.xs, { flex: 1, textAlign: 'center', fontWeight: '500', color: c.gray400, paddingBottom: 4 }]}>{d}</Text>
          ))}
        </View>
        {rows.map((row, ri) => (
          <View key={ri} style={{ flexDirection: 'row', gap: 4 }}>
            {row.map((date, i) => {
              if (!date) return <View key={i} style={{ flex: 1 }} />;
              const done = isCompletedOn(habitId, date);
              const future = date > today;
              const day = String(Number(date.slice(-2)));
              return (
                <Pressable
                  key={i}
                  disabled={future}
                  accessibilityRole="button"
                  accessibilityLabel={day}
                  onPress={() => void toggleCompletion(habitId, date)}
                  style={{
                    flex: 1, aspectRatio: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: future ? c.gray100 : done ? c.emerald500 : c.gray100,
                    borderWidth: date === today ? 2 : 0, borderColor: '#818cf8',
                  }}
                >
                  <Text style={[ts.xs, { fontWeight: '500', color: future ? c.gray300 : done ? c.white : c.gray500 }]}>{day}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
