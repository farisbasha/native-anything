import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { HabitCard } from '../src/HabitCard';
import { useHabits } from '../src/hooks/useHabits';
import { useOverlay, Dialog } from '../src/overlay';
import { is } from '../src/rwa-defects';
import { Screen } from '../src/Screen';
import { c, ts } from '../src/theme';
import { Button, Card, Field, Label, ProgressBar, Select } from '../src/ui';
import { CATEGORY_COLORS, type Category } from '../src/types';
import { frequencyLabel } from '../src/utils/frequency';
import { getToday } from '../src/utils/dateUtils';
import { calculateCurrentStreak } from '../src/utils/streakCalculator';

const CATEGORIES: (Category | 'All')[] = ['All', 'Health', 'Fitness', 'Productivity', 'Learning', 'Mindfulness', 'Social', 'Other'];
const SORTS = [
  ['created', 'Newest first'],
  ['name', 'Name (A–Z)'],
  ['streak', 'Streak (high–low)'],
] as const;

/** web: pages/Dashboard.tsx at `/`. */
export default function Dashboard() {
  const { habits, logs, loading, categoryFilter, setCategoryFilter, sort, setSort, search, setSearch, logsForHabit, isCompletedOn, addHabit } = useHabits();
  const overlay = useOverlay();
  const today = getToday();

  const visible = useMemo(() => {
    let list = [...habits];
    if (categoryFilter !== 'All') list = list.filter((h) => h.category === categoryFilter);
    if (search.trim()) list = list.filter((h) => h.name.toLowerCase().includes(search.trim().toLowerCase()));
    list.sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : sort === 'created'
          ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          : calculateCurrentStreak(logsForHabit(b.id)) - calculateCurrentStreak(logsForHabit(a.id)),
    );
    return list;
  }, [habits, categoryFilter, search, sort, logsForHabit]);

  const doneToday = habits.filter((h) => isCompletedOn(h.id, today)).length;
  const pct = habits.length ? (doneToday / habits.length) * 100 : 0;
  const nextSort = () => setSort(SORTS[(SORTS.findIndex((s) => s[0] === sort) + 1) % SORTS.length][0]);

  const openCreate = () =>
    overlay.show(
      <CreateHabit
        onClose={() => overlay.show(null)}
        onSubmit={async (v) => {
          await addHabit(v);
          overlay.show(null);
        }}
      />,
    );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View>
          <Text
            accessibilityRole="header"
            style={[ts.xxl, { fontWeight: '700', color: is('wrong-text-color') ? '#dc2626' : c.gray900 }, is('larger-type') && { fontSize: 32, lineHeight: 40 }]}
          >
            Dashboard
          </Text>
          {is('missing-text') ? null : (
            <Text style={[ts.sm, { color: c.gray500 }]}>{`${habits.length} habit${habits.length === 1 ? '' : 's'} · ${logs.length} check-ins all time`}</Text>
          )}
          {is('extra-text') ? <Text style={[ts.sm, { color: c.gray500 }]}>Beta preview</Text> : null}
        </View>
        <Button
          label={is('changed-text') ? '+ Add habit' : '+ New habit'}
          onPress={openCreate}
          style={[is('wrong-background') && { backgroundColor: '#16a34a' }, is('smaller-control') && { paddingVertical: 2 }]}
        />
      </View>

      {habits.length > 0 ? (
        <Card style={is('shifted-block') ? { marginTop: 40 } : undefined}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text accessibilityRole="header" style={[ts.sm, { fontWeight: '600', color: c.gray800 }]}>Today</Text>
            <Text style={[ts.sm, { color: c.gray500 }]}>{`${doneToday} of ${habits.length} done`}</Text>
          </View>
          <ProgressBar value={pct} />
        </Card>
      ) : null}

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {CATEGORIES.map((cat) => {
            const on = categoryFilter === cat;
            return (
              <Pressable
                key={cat}
                accessibilityRole="button"
                accessibilityLabel={cat}
                onPress={() => setCategoryFilter(cat)}
                style={{
                  borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: on ? c.indigo600 : c.white,
                  // web: ring-1 is a box-shadow, it does not add to the box
                  boxShadow: on ? undefined : `0 0 0 1px ${c.gray200}`,
                }}
              >
                <Text style={[ts.sm, { fontWeight: '500', color: on ? c.white : c.gray600 }]}>{cat}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={{ gap: 8 }}>
          <Field value={search} onChangeText={setSearch} placeholder="Search habits…" style={{ maxWidth: 320 }} />
          <Select value={SORTS.find((s) => s[0] === sort)?.[1] ?? ''} onPress={nextSort} style={{ width: 160 }} />
        </View>
      </View>

      {loading ? null : habits.length === 0 ? (
        <Text style={[ts.sm, { color: c.gray500, textAlign: 'center' }]}>No habits yet</Text>
      ) : visible.length === 0 ? (
        <Text style={[ts.sm, { color: c.gray500, textAlign: 'center' }]}>No matches</Text>
      ) : (
        <View style={{ gap: 16 }}>
          {visible.map((h) => (
            <HabitCard key={h.id} habit={h} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const TARGETS = [7, 6, 5, 4, 3, 2, 1];

/** web: forms/HabitForm.tsx inside habits/CreateHabitModal.tsx. */
function CreateHabit({ onClose, onSubmit }: { onClose: () => void; onSubmit: (v: { name: string; description: string; category: Category; color: string; targetPerWeek: number }) => Promise<void> }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('Health');
  const [target, setTarget] = useState(7);
  const cats = Object.keys(CATEGORY_COLORS) as Category[];
  return (
    <Dialog title="New habit" onClose={onClose}>
      <View style={{ gap: 16 }}>
        <View>
          <Label>Name</Label>
          <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Morning run" />
        </View>
        {/* web: a <textarea> is an inline box, which leaves 6 dp of line-box space under it */}
        <View style={{ marginBottom: 6 }}>
          <Label>Description</Label>
          <Field label="Description" multiline value={description} onChangeText={setDescription} placeholder="Optional — what does completing this look like?" />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Label>Category</Label>
            <Select label="Category" value={category} onPress={() => setCategory(cats[(cats.indexOf(category) + 1) % cats.length])} />
          </View>
          <View style={{ flex: 1 }}>
            <Label>How often?</Label>
            <Select label="How often?" value={frequencyLabel(target)} onPress={() => setTarget(TARGETS[(TARGETS.indexOf(target) + 1) % TARGETS.length])} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingTop: 8 }}>
          <Button label="Cancel" variant="secondary" onPress={onClose} />
          <Button
            label="Create habit"
            onPress={() => {
              if (name.trim().length < 2) return;
              void onSubmit({ name: name.trim(), description: description.trim(), category, color: CATEGORY_COLORS[category], targetPerWeek: target });
            }}
          />
        </View>
      </View>
    </Dialog>
  );
}
