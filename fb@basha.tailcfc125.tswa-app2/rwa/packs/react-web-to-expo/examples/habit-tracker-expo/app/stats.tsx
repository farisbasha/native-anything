import { useMemo, useState } from 'react';
import { Image, Text, View } from 'react-native';

import { useHabits } from '../src/hooks/useHabits';
import { Screen } from '../src/Screen';
import { c, ts } from '../src/theme';
import { Card, Select, StatCard } from '../src/ui';
import { calculateActiveDays, calculateOverallStats } from '../src/utils/statsCalculator';
import { calculateLongestStreak } from '../src/utils/streakCalculator';

const RANGES = [30, 60, 90];

/** web: pages/Stats.tsx at `/stats`. The recharts charts, the category pie and the heatmap are stand-in frames: their insides are not compared (see MAPPING.md). */
export default function Stats() {
  const { habits, logs, loading } = useHabits();
  const [range, setRange] = useState(30);
  const overall = useMemo(() => calculateOverallStats(habits, logs, range), [habits, logs, range]);
  const activeDays = useMemo(() => calculateActiveDays(logs, range), [logs, range]);
  const longest = useMemo(
    () => habits.reduce((m, h) => Math.max(m, calculateLongestStreak(logs.filter((l) => l.habitId === h.id))), 0),
    [habits, logs],
  );
  if (loading) return <Screen><View /></Screen>;
  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text accessibilityRole="header" style={[ts.xxl, { fontWeight: '700', color: c.gray900 }]}>Stats</Text>
        <Select value={`Last ${range} days`} onPress={() => setRange(RANGES[(RANGES.indexOf(range) + 1) % RANGES.length])} style={{ width: 160 }} />
      </View>
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <StatCard style={{ flex: 1 }} label="Total habits" value={overall.totalHabits} />
          <StatCard style={{ flex: 1 }} label="Total check-ins" value={overall.totalCompletions} />
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <StatCard style={{ flex: 1 }} label={`Avg completion (${range}d)`} value={`${overall.avgCompletionRate}%`} />
          <StatCard style={{ flex: 1 }} label="Longest streak" value={`${longest} days`} />
        </View>
      </View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text accessibilityRole="header" style={[ts.sm, { fontWeight: '600', color: c.gray800 }]}>Check-ins over time</Text>
          <Text style={[ts.xs, { color: c.gray400 }]}>{`${activeDays} active days`}</Text>
        </View>
        <Image accessible source={require('../src/assets/chart.png')} style={{ width: '100%', height: 240 }} />
      </Card>
      <Card>
        <Text accessibilityRole="header" style={[ts.sm, { fontWeight: '600', color: c.gray800, marginBottom: 12 }]}>By category</Text>
        <Image accessible source={require('../src/assets/chart.png')} style={{ width: '100%', height: 260 }} />
      </Card>
    </Screen>
  );
}
