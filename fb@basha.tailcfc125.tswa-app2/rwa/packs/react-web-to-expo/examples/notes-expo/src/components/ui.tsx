import { Link, router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bs, type } from '../theme';

/** Bootstrap `Container className="my-4"`: 12 dp side padding (gutter 1.5rem / 2), 24 dp above and below. */
export function Screen({ children, overlay }: { children: ReactNode; overlay?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: bs.white, paddingTop: insets.top }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 24 }}
      >
        {children}
      </ScrollView>
      {overlay}
    </View>
  );
}

/** Bootstrap `Row` (negative gutter margins) and `Col` (gutter padding). */
export const Row = ({ children, style }: { children: ReactNode; style?: object }) => (
  <View style={[{ flexDirection: 'row', marginHorizontal: -12 }, style]}>{children}</View>
);
export const Col = ({ children, auto }: { children: ReactNode; auto?: boolean }) => (
  <View style={[{ paddingHorizontal: 12 }, auto ? null : { flex: 1 }]}>{children}</View>
);

type Variant = 'primary' | 'outline-secondary' | 'outline-danger';
const palette: Record<Variant, { fg: string; bg: string; border: string }> = {
  primary: { fg: bs.white, bg: bs.primary, border: bs.primary },
  'outline-secondary': { fg: bs.secondary, bg: bs.white, border: bs.secondary },
  'outline-danger': { fg: bs.danger, bg: bs.white, border: bs.danger },
};

/** Bootstrap `Button`: 38 dp high (6 dp padding, 1 dp border, 24 dp line), radius 6. */
export function Button({
  label,
  variant,
  onPress,
  accessibilityLabel,
  style,
}: {
  style?: object;
  label: string;
  variant: Variant;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const p = palette[variant];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[s.btn, { backgroundColor: p.bg, borderColor: p.border }, style]}
    >
      <Text style={[type.body, { color: p.fg }]}>{label}</Text>
    </Pressable>
  );
}

/** web: `<Link to=...><Button/></Link>`, an anchor that wraps a button (two nodes with the same name). */
export function LinkButton({ href, label, variant, style }: { href: Href; label: string; variant: Variant; style?: object }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={label}>
        {/* The inner button handles the touch itself: a nested Pressable without onPress would swallow it. */}
        <Button label={label} variant={variant} style={style} onPress={() => router.push(href)} />
      </Pressable>
    </Link>
  );
}

// alignSelf: a React Native Text stretches to its column, a web label is as wide as its text.
export const Label = ({ children }: { children: string }) => (
  <Text style={[type.body, { marginBottom: 8, alignSelf: 'flex-start' }]}>{children}</Text>
);

/** Bootstrap `Form.Control`: 38 dp high, radius 6, 1 dp border. */
export function FormControl({ multiline, style, ...rest }: TextInputProps) {
  return (
    <TextInput
      multiline={multiline}
      placeholderTextColor={bs.placeholder}
      style={[
        s.control,
        multiline ? { textAlignVertical: 'top', paddingVertical: 6 } : { height: 38, paddingVertical: 0 },
        style,
      ]}
      {...rest}
    />
  );
}

const s = StyleSheet.create({
  btn: { borderWidth: 1, borderRadius: 6, paddingVertical: 6, paddingHorizontal: 12 },
  control: {
    borderWidth: 1,
    borderColor: bs.border,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 16,
    color: bs.body,
    backgroundColor: bs.white,
    includeFontPadding: false,
  },
});
