import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useHabits } from './hooks/useHabits';
import { c, categoryColors, ts } from './theme';
import type { Habit } from './types';
import { CategoryBadge, Badge, CheckinButton } from './ui';
import { effectiveTarget, frequencyLabelShort, isDaily, calculateWeeklyStreak, completionsInWeek } from './utils/frequency';
import { calculateCurrentStreak } from './utils/streakCalculator';
import { getToday } from './utils/dateUtils';

/** web: habits/StreakBadge.tsx. */
export function StreakBadge({ current, unit = 'day' }: { current: number; unit?: 'day' | 'week' }) {
  const [bgc, fgc] = current >= 30 ? ['#ffedd5', '#c2410c'] : current >= 7 ? ['#fef3c7', '#b45309'] : [c.gray100, c.gray600];
  return <Badge bgColor={bgc} fgColor={fgc}>{`${current > 0 ? '🔥' : '·'} ${current} ${unit}${current === 1 ? '' : 's'}`}</Badge>;
}

/** web: habits/WeekProgress.tsx. */
export function WeekProgress({ done, target }: { done: number; target: number }) {
  const met = done >= target;
  const dots = target * 6 + (target - 1) * 2;
  return (
    // web: one inline-flex span (dots, then the text). One Text node whose left padding holds the dots keeps that one box.
    <View style={{ alignSelf: 'flex-start', height: 24 }}>
      <Text style={[ts.xs, { color: c.gray500, paddingLeft: dots + 6, marginTop: 6 }]}>{`${done}/${target} this week`}</Text>
      <View style={{ position: 'absolute', left: 0, top: 11, flexDirection: 'row', gap: 2 }} pointerEvents="none">
        {Array.from({ length: target }).map((_, i) => (
          <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i < done ? (met ? '#10b981' : '#6366f1') : c.gray300 }} />
        ))}
      </View>
    </View>
  );
}

/** web: habits/HabitCard.tsx. */
export function HabitCard({ habit }: { habit: Habit }) {
  const { logsForHabit, isCompletedOn, toggleCompletion } = useHabits();
  const logs = logsForHabit(habit.id);
  const daily = isDaily(habit);
  const target = effectiveTarget(habit);
  return (
    <View
      style={{
        backgroundColor: c.white, borderRadius: 12, borderWidth: 1, borderColor: c.gray200, borderLeftWidth: 4,
        borderLeftColor: categoryColors[habit.category].hex, padding: 20, boxShadow: '0 1px 2px 0 rgba(0,0,0,0.05)',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={habit.name} onPress={() => router.push(`/habit/${habit.id}`)}>
          <Text accessibilityRole="header" style={[ts.base, { fontWeight: '600', color: c.gray900 }]}>{habit.name}</Text>
        </Pressable>
        <CheckinButton completed={isCompletedOn(habit.id, getToday())} onToggle={() => void toggleCompletion(habit.id)} />
      </View>
      {habit.description ? (
        <Text numberOfLines={2} style={[ts.sm, { color: c.gray500, marginTop: 6 }]}>{habit.description}</Text>
      ) : null}
      <View style={{ marginTop: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <CategoryBadge category={habit.category} />
        {daily ? (
          <StreakBadge current={calculateCurrentStreak(logs)} />
        ) : (
          <>
            <Badge bgColor={c.gray100} fgColor={c.gray600}>{frequencyLabelShort(target)}</Badge>
            <StreakBadge current={calculateWeeklyStreak(logs, target)} unit="week" />
          </>
        )}
      </View>
      {!daily ? (
        <View style={{ marginTop: 12 }}>
          <WeekProgress done={completionsInWeek(logs)} target={target} />
        </View>
      ) : null}
      {/* web: an Edit / Delete row that is transparent until hover (opacity-0): not drawn, its height is kept */}
      <View style={{ marginTop: 16, height: 16 }} />
    </View>
  );
}
