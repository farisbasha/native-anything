import type { ReactNode } from 'react';
import { Image, Pressable, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { c, categoryColors, ts } from './theme';

/** web: ui/Card.tsx (`rounded-xl border bg-white p-5 shadow-sm`). */
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View
    style={[
      { backgroundColor: c.white, borderRadius: 12, borderWidth: 1, borderColor: c.gray200, padding: 20, boxShadow: '0 1px 2px 0 rgba(0,0,0,0.05)' }, // tailwind shadow-sm
      style,
    ]}
  >
    {children}
  </View>
);

type Variant = 'primary' | 'secondary' | 'danger';
const bg: Record<Variant, string> = { primary: c.indigo600, secondary: c.gray100, danger: '#dc2626' };
const fg: Record<Variant, string> = { primary: c.white, secondary: c.gray800, danger: c.white };

/** web: ui/Button.tsx. `md` = px-4 py-2 (36 dp high), `sm` = px-3 py-1.5 (32 dp). */
export function Button({
  label, variant = 'primary', size = 'md', onPress, style, textStyle,
}: {
  label: string; variant?: Variant; size?: 'sm' | 'md'; onPress?: () => void;
  style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        {
          backgroundColor: bg[variant], borderRadius: 8, alignItems: 'center', justifyContent: 'center',
          paddingHorizontal: size === 'sm' ? 12 : 16, paddingVertical: size === 'sm' ? 6 : 8,
        },
        style,
      ]}
    >
      <Text style={[ts.sm, { fontWeight: '500', color: fg[variant] }, textStyle]}>{label}</Text>
    </Pressable>
  );
}

const field = {
  borderWidth: 1, borderColor: c.gray300, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
  backgroundColor: c.white, color: c.gray900, ...ts.sm,
} as const;

/** web: ui/Input.tsx `Input`. */
export const Field = ({
  label, value, onChangeText, placeholder, style, multiline,
}: {
  label?: string; value: string; onChangeText?: (s: string) => void; placeholder?: string;
  style?: StyleProp<ViewStyle>; multiline?: boolean;
}) => (
  <TextInput
    accessibilityLabel={label ?? placeholder}
    value={value}
    onChangeText={onChangeText}
    placeholder={placeholder}
    placeholderTextColor={c.gray400}
    multiline={multiline}
    style={[field, { includeFontPadding: false }, multiline ? { height: 58, textAlignVertical: 'top' } : { height: 38, paddingVertical: 0 }, style as object]}
  />
);

/** web: ui/Input.tsx `Select`. A native <select> is a box with the chosen value and an arrow; here a read-only field that opens the next option on tap. */
export const Select = ({
  label, value, onPress, style,
}: { label?: string; value: string; onPress?: () => void; style?: StyleProp<ViewStyle> }) => (
  // The web driver reads a <select> as an empty text box (its chosen value is not in the tree), so the field is an empty read-only
  // TextInput and the value is drawn over it as decorative text that the accessibility tree does not list.
  <View style={[{ height: 36 }, style]}>
    <TextInput
      accessibilityLabel={label}
      editable={false}
      value=""
      onPressIn={onPress}
      style={[field, { height: 36, paddingVertical: 0, includeFontPadding: false }]}
    />
    <Text
      importantForAccessibility="no"
      pointerEvents="none"
      style={[ts.sm, { position: 'absolute', left: 13, top: 8, color: c.gray900 }]}
    >
      {value}
    </Text>
  </View>
);

export const Label = ({ children }: { children: string }) => (
  <Text style={[ts.sm, { fontWeight: '500', color: c.gray700, marginBottom: 4 }]}>{children}</Text>
);

/** web: ui/Badge.tsx. */
export const Badge = ({ children, bgColor, fgColor }: { children: string; bgColor: string; fgColor: string }) => (
  // one Text node with its own padding and background, like the web's single <span> (a View around a Text would be two nodes)
  <Text
    style={[
      ts.xs,
      { fontWeight: '500', color: fgColor, backgroundColor: bgColor, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, overflow: 'hidden' },
    ]}
  >
    {children}
  </Text>
);
export const CategoryBadge = ({ category }: { category: string }) => (
  <Badge bgColor={categoryColors[category].bg} fgColor={categoryColors[category].fg}>
    {category}
  </Badge>
);

export const ProgressBar = ({ value }: { value: number }) => (
  <View style={{ height: 10, borderRadius: 999, backgroundColor: c.gray200, overflow: 'hidden' }}>
    <View style={{ height: 10, width: `${Math.max(0, Math.min(100, Math.round(value)))}%`, borderRadius: 999, backgroundColor: c.indigo600 }} />
  </View>
);

/** web: stats/StatCard.tsx. */
export const StatCard = ({ label, value, hint, style }: { label: string; value: string | number; hint?: string; style?: StyleProp<ViewStyle> }) => (
  <Card style={style}>
    <Text style={[ts.sm, { fontWeight: '500', color: c.gray500 }]}>{label}</Text>
    <Text style={[ts.xxl, { fontWeight: '700', color: c.gray900, marginTop: 4 }]}>{String(value)}</Text>
    {hint ? <Text style={[ts.xs, { color: c.gray400, marginTop: 4 }]}>{hint}</Text> : null}
  </Card>
);

/** web: checkin/CheckinButton.tsx. The check mark is drawn even when not completed (transparent), like the web's SVG. */
export function CheckinButton({ completed, onToggle, size = 40, label = 'today' }: { completed: boolean; onToggle: () => void; size?: number; label?: string }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={completed ? `Mark ${label} incomplete` : `Mark ${label} complete`}
      accessibilityState={{ selected: completed }}
      style={{
        width: size, height: size, borderRadius: size / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
        borderColor: completed ? c.emerald500 : c.gray300, backgroundColor: completed ? c.emerald500 : c.white,
      }}
    >
      <Image
        source={require('./assets/check.png')}
        accessible style={{ width: size / 2, height: size / 2, tintColor: completed ? c.white : 'rgba(255,255,255,0.004)' }}
      />
    </Pressable>
  );
}

export const Coin = ({ size }: { size: number }) => <Image accessible source={require('./assets/coin.png')} style={{ width: size, height: size }} />;

/**
 * web: an inline-flex span with an icon and a number is one element whose frame spans both. One Text whose left padding holds the
 * icon (drawn over it) keeps that one frame; `stretch` makes it as wide as its column like a block element.
 */
export const CoinText = ({ children, size, textStyle }: { children: string; size: number; textStyle: StyleProp<TextStyle> }) => (
  <View style={{ alignSelf: 'stretch' }}>
    <Text style={[textStyle, { paddingLeft: size + 6 }]}>{children}</Text>
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center' }}>
      <Coin size={size} />
    </View>
  </View>
);
