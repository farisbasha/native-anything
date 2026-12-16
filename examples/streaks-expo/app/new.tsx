// lib/features/habit/add_habit_sheet.dart: modal bottom sheet (Material 3: drag handle, radius 28, surfaceContainerLow).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { habitIconName } from '../src/habit-icons';
import type { IconName } from '../src/icon-paths';
import { Icon } from '../src/icons';
import { type HabitIconName, habitIcons, store } from '../src/store';
import { type Colors, palette, useColors, withAlpha } from '../src/theme';
import { Txt, textStyle } from '../src/type';

export default function NewHabitSheet() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<HabitIconName>('water');
  const [color, setColor] = useState(palette[0]);
  const [goal, setGoal] = useState(7);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const v = name.trim();
    if (v === '') return setError('Give your habit a name');
    if (v.length > 30) return setError('Keep it under 30 characters');
    store.addHabit({ name: v, icon, color, goalDays: goal });
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.32)', justifyContent: 'flex-end' }}>
      <Pressable style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} onPress={() => router.back()} />
      <KeyboardAvoidingView behavior="padding">
        <View
          style={{
            backgroundColor: c.surfaceContainerLow,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            maxHeight: '100%',
            paddingTop: 48,
          }}
        >
          <View style={{ position: 'absolute', top: 22, left: 0, right: 0, alignItems: 'center' }}>
            <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: withAlpha(c.onSurfaceVariant, 0.4) }} />
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 + insets.bottom }} keyboardShouldPersistTaps="handled">
            <Txt v="headlineSmall" color={c.onSurface}>
              New habit
            </Txt>
            <View style={{ height: 16 }} />
            <NameField c={c} value={name} onChange={(v) => { setError(null); setName(v); }} onSubmit={save} error={error} />
            <View style={{ height: 18 }} />
            <Txt v="titleSmall" color={c.onSurface}>
              Icon
            </Txt>
            <View style={{ height: 8 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {habitIcons.map((h) => (
                <Chip key={h.id} c={c} label={h.label} icon={habitIconName[h.id]} selected={h.id === icon} onPress={() => setIcon(h.id)} />
              ))}
            </View>
            <View style={{ height: 18 }} />
            <Txt v="titleSmall" color={c.onSurface}>
              Color
            </Txt>
            <View style={{ height: 8 }} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {palette.map((p) => (
                <Pressable key={p} accessibilityLabel="Color" onPress={() => setColor(p)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: p, alignItems: 'center', justifyContent: 'center' }}>
                  {p === color && <Icon name="check_rounded" size={18} color="#FFFFFF" />}
                </Pressable>
              ))}
            </View>
            <View style={{ height: 18 }} />
            <Txt v="titleSmall" color={c.onSurface}>
              Goal
            </Txt>
            <View style={{ height: 8 }} />
            <Segmented c={c} options={[[3, '3 days'], [5, '5 days'], [7, 'Every day']]} value={goal} onChange={setGoal} />
            <View style={{ height: 24 }} />
            <Pressable onPress={save} style={{ height: 52, borderRadius: 16, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Txt v="labelLarge" color={c.onPrimary}>
                Add habit
              </Txt>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** OutlinedBorder TextFormField: 56 dp high, 1 dp outline, label 12 sp when floated (empty and focused). */
function NameField({ c, value, onChange, onSubmit, error }: { c: Colors; value: string; onChange: (v: string) => void; onSubmit: () => void; error: string | null }) {
  const [focused, setFocused] = useState(true);
  const floated = focused || value !== '';
  const border = error ? '#BA1A1A' : focused ? c.primary : c.outline;
  return (
    <View>
      <View style={{ height: 56, borderRadius: 4, borderWidth: focused ? 2 : 1, borderColor: border, justifyContent: 'center', paddingHorizontal: focused ? 15 : 16 }}>
        <TextInput
          autoFocus
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          placeholder={floated ? 'e.g. Stretch for 10 minutes' : undefined}
          placeholderTextColor={c.onSurfaceVariant}
          autoCapitalize="sentences"
          accessibilityLabel="Name"
          style={[textStyle('bodyLarge', c.onSurface), { padding: 0, margin: 0, height: 24 }]}
        />
        <View style={{ position: 'absolute', left: 12, top: -9, paddingHorizontal: 4, backgroundColor: c.surfaceContainerLow }}>
          <Txt v="bodySmall" color={error ? '#BA1A1A' : focused ? c.primary : c.onSurfaceVariant}>
            Name
          </Txt>
        </View>
      </View>
      {error && (
        <View style={{ paddingLeft: 16, paddingTop: 4 }}>
          <Txt v="bodySmall" color="#BA1A1A">
            {error}
          </Txt>
        </View>
      )}
    </View>
  );
}

/** ChoiceChip: 32 dp high, radius 8, 1 dp outline; selected fills with secondaryContainer. */
function Chip({ c, label, icon, selected, onPress }: { c: Colors; label: string; icon: IconName; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        height: 32,
        borderRadius: 8,
        borderWidth: selected ? 0 : 1,
        borderColor: c.outlineVariant,
        backgroundColor: selected ? c.secondaryContainer : 'transparent',
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: selected ? 9 : 8,
        paddingRight: 8,
      }}
    >
      <Icon name={icon} size={18} color={selected ? c.onSecondaryContainer : c.onSurfaceVariant} />
      <View style={{ width: 8 }} />
      <Txt v="labelLarge" color={selected ? c.onSecondaryContainer : c.onSurfaceVariant}>
        {label}
      </Txt>
      <View style={{ width: 0 }} />
    </Pressable>
  );
}

/** SegmentedButton: 40 dp high, stadium outline, 1 dp dividers, selected segment filled with secondaryContainer. */
function Segmented({ c, options, value, onChange }: { c: Colors; options: [number, string][]; value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ height: 40, flexDirection: 'row', borderRadius: 20, borderWidth: 1, borderColor: c.outline, overflow: 'hidden' }}>
      {options.map(([v, label], i) => (
        <Pressable
          key={v}
          onPress={() => onChange(v)}
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: v === value ? c.secondaryContainer : 'transparent',
            borderLeftWidth: i === 0 ? 0 : 1,
            borderLeftColor: c.outline,
          }}
        >
          <Txt v="labelLarge" color={v === value ? c.onSecondaryContainer : c.onSurface}>
            {label}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}
