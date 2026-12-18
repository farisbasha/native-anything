// lib/features/stats/stats_screen.dart
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heatmap, MiniBars } from '../../src/charts';
import { Icon } from '../../src/icons';
import { days, weekdayShort } from '../../src/format';
import { habitIconName } from '../../src/habit-icons';
import { useStore } from '../../src/store';
import { useColors } from '../../src/theme';
import { Txt } from '../../src/type';
import { LargeAppBar, SectionCard } from '../../src/widgets';
import { defect } from '../../src/defect';

export default function StatsScreen() {
  const store = useStore();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const counts = store.countsPerDay();
  const labels = Array.from({ length: 7 }, (_, k) => weekdayShort(store.daysAgo(6 - k)));
  const ranked = [...store.habits].sort((a, b) => store.streak(b) - store.streak(a));
  if (defect('d7-streak-order')) ranked.reverse();
  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView>
        <LargeAppBar c={c} top={insets.top} title="Stats" />
        <View style={{ paddingHorizontal: 20, paddingBottom: 32, gap: 14 }}>
          <SectionCard c={c} title="Habits done, last 7 days" label={`Habits done, last 7 days\n${counts.map((v, k) => `${v}\n${labels[k]}`).join('\n')}`}>
            <MiniBars values={counts} labels={labels} color={defect('d6-bar-colour') ? c.outline : c.primary} maxValue={store.habits.length} c={c} />
          </SectionCard>
          <SectionCard c={c} title="Consistency, last 12 weeks">
            <Heatmap weeks={store.heatmap()} color={c.primary} empty={c.surfaceContainerHighest} width={width - 76} />
          </SectionCard>
          <SectionCard c={c} title="Top streaks">
            <View>
              {ranked.map((h) => (
                <View key={h.id} accessible accessibilityLabel={`${h.name}\n${days(store.streak(h))}`} style={{ height: 56, flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ width: 24, alignItems: 'flex-start' }}>
                    <Icon name={habitIconName[h.icon]} color={h.color} />
                  </View>
                  <View style={{ width: 16 }} />
                  <View style={{ flex: 1, alignItems: 'flex-start' }}>
                    <Txt v="bodyLarge" color={c.onSurface}>
                      {h.name}
                    </Txt>
                  </View>
                  <Txt v="titleSmall" color={c.onSurface} weight="800">
                    {days(store.streak(h))}
                  </Txt>
                </View>
              ))}
              {ranked.length === 0 && (
                <Txt v="bodyMedium" color={c.onSurface}>
                  Nothing to show yet.
                </Txt>
              )}
            </View>
          </SectionCard>
        </View>
      </ScrollView>
    </View>
  );
}
