// Shared pieces of the Gymlog port: tokens from src/index.css of the original, one-to-one.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, type TextStyle, View, type ViewStyle } from 'react-native';

export const C = {
  bg: '#f6f7f9',
  surface: '#ffffff',
  text: '#1c1f23',
  muted: '#6b7280',
  border: '#e3e6ea',
  accent: '#e4572e',
  danger: '#c92a2a',
  success: '#2f9e44',
};

/** Body text of the original: 16 px, line-height 1.5, colour --text. */
export const base: TextStyle = { fontSize: 16, lineHeight: 24, color: C.text };
export const muted: TextStyle = { color: C.muted };
export const bold: TextStyle = { fontWeight: '700' };

export function T({ style, children, ...rest }: { style?: TextStyle | TextStyle[]; children?: ReactNode } & Record<string, unknown>) {
  return (
    <Text style={[base, style]} {...rest}>
      {children}
    </Text>
  );
}

/** h1: 32 px bold, margin 8 0 12. React Native has no margin collapsing: the following block sets its own marginTop to the collapsed gap. */
export function H1({ children, bottom = 0 }: { children: ReactNode; bottom?: number }) {
  return (
    <Text accessibilityRole="header" style={[base, { fontSize: 32, lineHeight: 48, fontWeight: '700', marginTop: 8, marginBottom: bottom }]}>
      {children}
    </Text>
  );
}

/** <main>: padding 16, scrolls. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
      {children}
    </ScrollView>
  );
}

/** h3 of a card: 18.72 px bold, line-height 1.5. */
export function H3({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return (
    <Text accessibilityRole="header" style={[base, { fontSize: 18.72, lineHeight: 28.08, fontWeight: '700' }, style]}>
      {children}
    </Text>
  );
}

/** .card: border 1, radius 10, padding 14, surface. */
export const card: ViewStyle = {
  backgroundColor: C.surface,
  borderWidth: 1,
  borderColor: C.border,
  borderRadius: 10,
  padding: 14,
};

/** Buttons: 7 x 12 padding, border 1, radius 8, 16 px / 24. */
export function Button({
  label,
  kind = 'solid',
  style,
  name,
  onPress,
  textStyle,
}: {
  label: string;
  kind?: 'solid' | 'danger' | 'ghost';
  style?: ViewStyle;
  name?: string;
  onPress?: () => void;
  textStyle?: TextStyle;
}) {
  const solid = kind === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name ?? label}
      onPress={onPress}
      style={[
        {
          paddingVertical: 7,
          paddingHorizontal: 12,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: kind === 'danger' ? C.danger : kind === 'ghost' ? C.border : C.accent,
          backgroundColor: solid ? C.accent : kind === 'danger' ? C.bg : C.surface,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Text style={[base, { color: solid ? '#ffffff' : kind === 'danger' ? C.danger : C.text, textAlign: 'center' }, textStyle]}>{label}</Text>
    </Pressable>
  );
}

/** Weight in kg, grouped like toLocaleString() in en-US. The space before "kg" does not break (the original's .weight is nowrap). */
export const kg = (v: number) => `${String(Number(v.toFixed(1))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}\u00a0kg`;

/** A form <label> (14 px, line-height 21, grid gap 4) over its input box (padding 7 9, border 1, radius 8, bg --bg). */
export function Field({
  label,
  hint,
  placeholder,
  height = 37,
  name,
}: {
  label: string;
  hint?: string;
  placeholder?: string;
  height?: number;
  name?: string;
}) {
  return (
    <View style={{ rowGap: 4 }}>
      <Text style={[base, { fontSize: 14, lineHeight: 21 }]}>{label}</Text>
      {hint ? <Text style={[base, muted, { fontSize: 14, lineHeight: 21 }]}>{hint}</Text> : null}
      <TextInput
        accessibilityLabel={name ?? label}
        placeholder={placeholder ?? ''}
        placeholderTextColor="#9aa1ab"
        style={{
          height,
          paddingVertical: 0,
          paddingHorizontal: 10,
          borderWidth: 1,
          borderColor: C.border,
          borderRadius: 8,
          backgroundColor: C.bg,
          color: C.text,
          fontSize: 14,
        }}
      />
    </View>
  );
}
