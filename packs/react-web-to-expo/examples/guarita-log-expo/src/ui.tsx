// Shared pieces of the GuaritaLog port: Tailwind 4 tokens the original uses, one-to-one (read from the web tree's colours).
import type { ReactNode } from 'react';
import { Pressable, Text, type TextStyle, View, type ViewStyle } from 'react-native';

export const C = {
  gray900: '#101828', // bg-gray-900: the page
  gray800: '#1e2939', // bg-gray-800: cards, list
  gray700: '#364153', // bg-gray-700: input, textarea
  gray600: '#4a5565', // bg-gray-600: grey buttons
  gray400: '#99a1af', // placeholder:text-gray-400
  blue500: '#2b7fff', // bg-blue-500, text-blue-500
  blue600: '#155dfc', // bg-blue-600
  white: '#ffffff',
};

/** Body text of the original: Tailwind text-base 16 px, line-height 24, white on these pages. */
export const base: TextStyle = { fontSize: 16, lineHeight: 24, color: C.white };

export function T({ style, children, ...rest }: { style?: TextStyle | TextStyle[]; children?: ReactNode } & Record<string, unknown>) {
  return (
    <Text style={[base, style]} {...rest}>
      {children}
    </Text>
  );
}

/** text-4xl h1: 36 px / 40, bold (the home page uses extrabold 800 and tracking-tight on its own). */
export function H1({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return (
    <Text accessibilityRole="header" style={[base, { fontSize: 36, lineHeight: 40, fontWeight: '700' }, style]}>
      {children}
    </Text>
  );
}

/** The page div: bg-gray-900 flex flex-col items-center min-h-screen p-4. */
export function Page({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, alignItems: 'center', padding: 16, backgroundColor: C.gray900 }}>{children}</View>;
}

/** A Tailwind button: px-N py-3 rounded-md (6 dp), 16 / 24 text, so 48 dp high. */
export function Button({
  label,
  bg,
  px,
  bold,
  style,
  onPress,
}: {
  label: string;
  bg: string;
  px: number;
  bold?: boolean;
  style?: ViewStyle;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[{ paddingVertical: 12, paddingHorizontal: px, borderRadius: 6, backgroundColor: bg }, style]}
    >
      <T style={{ textAlign: 'center', ...(bold ? { fontWeight: '700' } : null) }}>{label}</T>
    </Pressable>
  );
}
