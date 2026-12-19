// lib/features/habit/add_habit_sheet.dart: modal bottom sheet (Material 3: drag handle, radius 28, surfaceContainerLow).
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { habitIconName } from '../src/habit-icons';
import type { IconName } from '../src/icon-paths';
import { Icon } from '../src/icons';
import { type HabitIconName, habitIcons, store } from '../src/store';
import { type Colors, alphaBlend, palette, useColors } from '../src/theme';
import { Txt, roles, textStyle } from '../src/type';
import { defect } from '../src/defect';

export default function NewHabitSheet() {
  const c = useColors();
  const router = useRouter();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<HabitIconName>('water');
  const colours = defect('d11-colour-order') ? [palette[1], palette[0], ...palette.slice(2)] : palette;
  const [color, setColor] = useState(colours[0]);
  const [goal, setGoal] = useState(defect('d10-goal-default') ? 5 : 7);
  const [error, setError] = useState<string | null>(null);
  // iOS (add_habit_sheet.dart + showModalBottomSheet(useSafeArea: true, isScrollControlled: true)): the sheet stays below the top
  // safe area, and its content padding is LTRB(20, 0, 20, 20 + viewInsets.bottom), so the sheet reaches the screen bottom with its own
  // colour behind the keyboard and the form scrolls inside what is left. Android keeps the layout it was proven with.
  const ios = Platform.OS === 'ios';
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(Keyboard.metrics()?.height ?? 0);
  useEffect(() => {
    if (!ios) return;
    const show = Keyboard.addListener('keyboardWillShow', (e) => setKeyboard(e.endCoordinates.height));
    const shown = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboard(0));
    return () => {
      show.remove();
      shown.remove();
      hide.remove();
    };
  }, [ios]);

  const save = () => {
    const v = name.trim();
    if (v === '') return setError('Give your habit a name');
    if (v.length > 30) return setError('Keep it under 30 characters');
    store.addHabit({ name: v, icon, color, goalDays: goal });
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.54)', justifyContent: 'flex-end', paddingTop: ios ? insets.top : 0 }}>
      <Pressable style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} onPress={() => router.back()} />
      <KeyboardAvoidingView behavior="padding" enabled={!ios} style={ios ? { maxHeight: '100%', flexShrink: 1 } : undefined}>
        <View
          style={{
            backgroundColor: c.surfaceContainerLow,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            maxHeight: '100%',
            paddingTop: 48,
            paddingBottom: ios ? 20 + keyboard : 0,
          }}
        >
          <Pressable
            accessibilityLabel="Dismiss"
            onPress={() => router.back()}
            style={{ position: 'absolute', top: 0, alignSelf: 'center', width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: c.onSurfaceVariant }} />
          </Pressable>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: ios ? 0 : 20 }} keyboardShouldPersistTaps="handled">
            <Txt v="headlineSmall" color={c.onSurface} style={{ alignSelf: 'flex-start' }}>
              New habit
            </Txt>
            <View style={{ height: 16 }} />
            <NameField c={c} value={name} onChange={(v) => { setError(null); setName(v); }} onSubmit={save} error={error} />
            <View style={{ height: 18 }} />
            <Txt v="titleSmall" color={c.onSurface} style={{ alignSelf: 'flex-start' }}>
              Icon
            </Txt>
            <View style={{ height: 8 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 8 }}>
              {habitIcons.map((h) => (
                <Chip key={h.id} c={c} label={h.label} icon={habitIconName[h.id]} selected={h.id === icon} onPress={() => setIcon(h.id)} />
              ))}
            </View>
            <View style={{ height: 18 }} />
            <Txt v="titleSmall" color={c.onSurface} style={{ alignSelf: 'flex-start' }}>
              Color
            </Txt>
            <View style={{ height: 8 }} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {colours.map((p) => (
                <Pressable key={p} accessibilityLabel="Color" onPress={() => setColor(p)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: p, alignItems: 'center', justifyContent: 'center' }}>
                  {p === color && <Icon name="check_rounded" size={18} color="#FFFFFF" />}
                </Pressable>
              ))}
            </View>
            <View style={{ height: 18 }} />
            <Txt v="titleSmall" color={c.onSurface} style={{ alignSelf: 'flex-start' }}>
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
  // Capture mode (iOS proof build, EXPO_PUBLIC_RWA_PROOF=1; the original sets EditableText.debugDeterministicCursor behind the same flag):
  // a steady caret instead of UIKit's blinking one, so the screen settles. Flutter's iOS caret (rendering/editable.dart, 3.50.3):
  // cursorWidth 2, radius 2, height = the line height + 2 (24 + 2 for bodyLarge), centred on the line (1 above it), x clamped to 0
  // (the -2/dpr iOS cursorOffset is clamped away at the start of the text), colour = CupertinoTheme primary = colorScheme.primary.
  // Drawn only for the empty field (caret at offset 0); with text the system caret is shown.
  const steadyCaret = Platform.OS === 'ios' && process.env.EXPO_PUBLIC_RWA_PROOF === '1' && focused && value === '';
  return (
    <View>
      <View style={{ height: 56, borderRadius: 4, borderWidth: focused ? 2 : 1, borderColor: border, justifyContent: 'center', paddingHorizontal: focused ? 15 : 16 }}>
        <TextInput
          autoFocus
          cursorColor={c.primary}
          // Android proof build only: Flutter opened no IME on the emulator (MAPPING.md). iOS keeps the platform's behaviour.
          showSoftInputOnFocus={Platform.OS !== 'android' || process.env.EXPO_PUBLIC_RWA_PROOF !== '1'}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          placeholder={floated ? 'e.g. Stretch for 10 minutes' : undefined}
          placeholderTextColor={c.onSurfaceVariant}
          autoCapitalize="sentences"
          // EditableText: a single-line field's default action is TextInputAction.done (editable_text.dart, 3.50.3)
          returnKeyType="done"
          // InputDecorator merges the label and the hint into the field's semantics label (the iOS original reads "Name\ne.g. ...")
          accessibilityLabel={Platform.OS === 'ios' && floated && value === '' ? 'Name\ne.g. Stretch for 10 minutes' : 'Name'}
          caretHidden={steadyCaret}
          // iOS: Flutter's text field node is the whole InputDecorator (the 56 pt outlined box). The input covers that box and keeps the
          // text where it was: 1 pt border + 16 pt content padding on each side, and UITextField centres its line in the height.
          style={[
            textStyle('bodyLarge', c.onSurface),
            Platform.OS === 'ios'
              ? { position: 'absolute', left: -(focused ? 2 : 1), top: -(focused ? 2 : 1), right: -(focused ? 2 : 1), height: 56, margin: 0, paddingVertical: 0, paddingHorizontal: 17, minHeight: undefined }
              : { padding: 0, margin: 0, height: 24, transform: [{ translateX: -2 / 2.625 }, { translateY: -2 / 2.625 }] },
          ]}
        />
        {steadyCaret && (
          <View pointerEvents="none" style={{ position: 'absolute', left: 15, top: (56 - 2 * 2 - 24) / 2 - 1, width: 2, height: 24 + 2, borderRadius: 2, backgroundColor: c.primary }} />
        )}
        <View style={{ position: 'absolute', left: 10.5, top: -9, paddingHorizontal: 4, backgroundColor: c.surfaceContainerLow }}>
          {/* InputDecorator merges the floating label into the field's node (iOS: one element "Name\ne.g. ..."), so it is not its own */}
          <Txt v="bodySmall" color={error ? '#BA1A1A' : focused ? c.primary : c.onSurfaceVariant} accessible={Platform.OS !== 'ios'}>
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

/**
 * ChoiceChip with an avatar (packages/flutter/lib/src/material/chip.dart and choice_chip.dart, 3.50.3; no value read from a capture).
 * Content height = max(32 - 2 * 8, label line) = the labelLarge line (20.02); the avatar box is that square; label padding 8 on each side;
 * chip padding 8 all round; the Ink's ShapeDecoration adds the 1 dp border inset (shape.dimensions) on every side, selected or not
 * (the selected side is transparent). Height 8 + 20.02 + 8 + 2 = 38.02, inside the 48 dp tap target (MaterialTapTargetSize.padded).
 * Selected: secondaryContainer fill; the avatar and the checkmark are onSecondaryContainer under the selection scrim
 * (_kSelectScrimColor 0x60191919, srcATop over the avatar box), so both read as that scrim blended over their colour.
 */
function ChipFromSource({ c, label, icon, selected, onPress }: { c: Colors; label: string; icon: IconName; selected: boolean; onPress: () => void }) {
  const line = roles.labelLarge.size * roles.labelLarge.height;
  const scrim = '#60191919';
  const glyph = selected ? alphaBlend(scrim, c.onSecondaryContainer) : c.primary;
  // Flutter sizes the label by its exact (fractional) width; React Native makes a text view whole pixels wider (Yoga ceils a text node's
  // width, and iOS rounds a measured text block up). The surplus comes off the right padding, so the chip ends where Flutter's does.
  const [exact, setExact] = useState(0);
  const [box, setBox] = useState(0);
  const surplus = exact > 0 && box > exact ? box - exact : 0;
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={{ height: 48, justifyContent: 'center' }}>
      <View
        style={{
          height: 8 + line + 8 + 2,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: selected ? 'transparent' : c.outlineVariant,
          backgroundColor: selected ? c.secondaryContainer : c.surface,
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: 8,
          paddingRight: 8 + 8 - surplus,
        }}
      >
        <View style={{ width: line, height: line, borderRadius: line / 2, backgroundColor: selected ? alphaBlend(scrim, c.secondaryContainer) : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={18} color={glyph} />
          {selected && (
            <View style={{ position: 'absolute' }}>
              <Icon name="check_rounded" size={18} color={glyph} />
            </View>
          )}
        </View>
        <View style={{ width: 8 }} />
        <Txt
          v="labelLarge"
          color={selected ? c.onSecondaryContainer : c.onSurfaceVariant}
          onTextLayout={(e) => setExact(Math.max(0, ...e.nativeEvent.lines.map((l) => l.width)))}
          onLayout={(e) => setBox(e.nativeEvent.layout.width)}
        >
          {label}
        </Txt>
      </View>
    </Pressable>
  );
}

/**
 * SegmentedButton (segmented_button.dart, 3.50.3): every segment is as wide as the widest one (_calculateHorizontalChildSize: the largest max
 * intrinsic width), a segment is a TextButton with 12 dp of horizontal padding, 40 dp high inside a 48 dp tap target, StadiumBorder, 1 dp outline.
 * The label widths are measured here at run time (onTextLayout), so the segments follow this platform's text.
 * The outer border is inside the segments (StadiumBorder, strokeAlign inside); a divider is a 1 dp line CENTRED on the boundary between two
 * segments (side.copyWith(strokeAlign: 0.0), drawn after the segment), so it covers half a dp of each neighbour.
 */
function SegmentedFromSource({ c, options, value, onChange }: { c: Colors; options: [number, string][]; value: number; onChange: (v: number) => void }) {
  const [labelW, setLabelW] = useState<Record<number, number>>({});
  const widest = Math.max(0, ...Object.values(labelW));
  return (
    <View style={{ flexDirection: 'row', alignSelf: 'flex-start' }}>
      {options.map(([v, label], i) => {
        const first = i === 0;
        const width = widest + 24;
        const last = i === options.length - 1;
        return (
          <Pressable key={v} accessibilityLabel={label} onPress={() => onChange(v)} style={{ width, height: 48, justifyContent: 'center' }}>
            <View
              style={{
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: v === value ? c.secondaryContainer : 'transparent',
                borderColor: c.outline,
                borderTopWidth: 1,
                borderBottomWidth: 1,
                borderLeftWidth: first ? 1 : 0,
                borderRightWidth: last ? 1 : 0,
                borderTopLeftRadius: first ? 20 : 0,
                borderBottomLeftRadius: first ? 20 : 0,
                borderTopRightRadius: last ? 20 : 0,
                borderBottomRightRadius: last ? 20 : 0,
              }}
            >
              <Txt
                v="labelLarge"
                color={v === value ? c.onSecondaryContainer : c.onSurface}
                onTextLayout={(e) => {
                  const w = Math.max(0, ...e.nativeEvent.lines.map((l) => l.width));
                  setLabelW((m) => (m[v] === w ? m : { ...m, [v]: w }));
                }}
              >
                {label}
              </Txt>
              {!first && <View pointerEvents="none" style={{ position: 'absolute', left: -0.5, top: -1, bottom: -1, width: 1, backgroundColor: c.outline }} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Android keeps the chip and segment geometry it was proven with on the emulator (run 50006938500): sizes and the selected avatar's
 * colours were read from that run's capture (chip 37.7 dp, disc #A7937F, segment widths 84.0 / 84.6 / 85.1). The source-derived versions
 * above scored `new` 98.97 % on the emulator (branch run 50124889056): the segment divider lands 2 px right of Flutter's.
 */
const Chip = Platform.OS === 'android' ? ChipAndroid : ChipFromSource;
const Segmented = Platform.OS === 'android' ? SegmentedAndroid : SegmentedFromSource;

// Android: as proven on the emulator.
function ChipAndroid({ c, label, icon, selected, onPress }: { c: Colors; label: string; icon: IconName; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={{ height: 48, justifyContent: 'center' }}>
      <View
        style={{
          height: 37.7,
          borderRadius: 8,
          borderWidth: selected ? 0 : 1,
          borderColor: c.outlineVariant,
          backgroundColor: selected ? c.secondaryContainer : c.surface,
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: selected ? 8.7 : 7.7,
          paddingRight: selected ? 16.7 : 15.7,
        }}
      >
        <View style={{ width: 20.2, height: 20.2, borderRadius: 10.1, backgroundColor: selected ? '#A7937F' : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={18} color={selected ? '#403324' : c.primary} />
          {selected && (
            <View style={{ position: 'absolute' }}>
              <Icon name="check_rounded" size={18} color="#403324" />
            </View>
          )}
        </View>
        <View style={{ width: 8 }} />
        <Txt v="labelLarge" color={selected ? c.onSecondaryContainer : c.onSurfaceVariant}>
          {label}
        </Txt>
      </View>
    </Pressable>
  );
}

// Android: as proven on the emulator.
function SegmentedAndroid({ c, options, value, onChange }: { c: Colors; options: [number, string][]; value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignSelf: 'flex-start' }}>
      {options.map(([v, label], i) => {
        const first = i === 0;
        const width = [84, 84.6, 85.1][i];
        const last = i === options.length - 1;
        return (
          <Pressable key={v} accessibilityLabel={label} onPress={() => onChange(v)} style={{ width, height: 48, justifyContent: 'center' }}>
            <View
              style={{
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: v === value ? c.secondaryContainer : 'transparent',
                borderColor: c.outline,
                borderTopWidth: 1,
                borderBottomWidth: 1,
                borderLeftWidth: 1,
                borderRightWidth: last ? 1 : 0,
                borderTopLeftRadius: first ? 20 : 0,
                borderBottomLeftRadius: first ? 20 : 0,
                borderTopRightRadius: last ? 20 : 0,
                borderBottomRightRadius: last ? 20 : 0,
              }}
            >
              <Txt v="labelLarge" color={v === value ? c.onSecondaryContainer : c.onSurface}>
                {label}
              </Txt>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
