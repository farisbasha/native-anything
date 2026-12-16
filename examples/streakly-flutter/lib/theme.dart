import 'package:flutter/widgets.dart';

// Port of src/constants/theme.ts: same token names and values.

class Palette {
  const Palette({
    required this.text,
    required this.background,
    required this.backgroundElement,
    required this.backgroundSelected,
    required this.textSecondary,
    required this.textMuted,
    required this.tint,
    required this.danger,
    required this.onAccent,
  });
  final Color text, background, backgroundElement, backgroundSelected;
  final Color textSecondary, textMuted, tint, danger, onAccent;
}

const lightColors = Palette(
  text: Color(0xFF000000),
  background: Color(0xFFFFFFFF),
  backgroundElement: Color(0xFFF0F0F3),
  backgroundSelected: Color(0xFFE0E1E6),
  textSecondary: Color(0xFF60646C),
  textMuted: Color(0xFFB9BBC6),
  tint: Color(0xFF5B5BD6),
  danger: Color(0xFFE5484D),
  onAccent: Color(0xFFFFFFFF),
);
const darkColors = Palette(
  text: Color(0xFFFFFFFF),
  background: Color(0xFF000000),
  backgroundElement: Color(0xFF1A1B1E),
  backgroundSelected: Color(0xFF2E3135),
  textSecondary: Color(0xFFB0B4BA),
  textMuted: Color(0xFF5A5E66),
  tint: Color(0xFF8B8DF8),
  danger: Color(0xFFFF6369),
  onAccent: Color(0xFFFFFFFF),
);

const habitColors = [
  '#5B5BD6',
  '#3E9BF7',
  '#12A594',
  '#30A46C',
  '#F5A623',
  '#F76B15',
  '#E5484D',
  '#D6409F',
];
const habitIcons = [
  '💧', '🏃', '🧘', '📚', '💪', '🥗', '😴', '✍️', //
  '🎸', '🧠', '🚭', '🦷', '💊', '🌱', '🚶', '☀️',
  '🧹', '💰', '📵', '🙏', '🎨', '🍎', '🚴', '❤️',
];

class Spacing {
  static const one = 4.0,
      two = 8.0,
      three = 16.0,
      four = 24.0,
      five = 32.0,
      six = 64.0;
}

const cardRadius = 28.0;
const cardPadding = Spacing.three + 2;
const alphaSoft = 0.14;
const alphaMedium = 0.25;

Color parseColor(String hex) =>
    Color(int.parse('FF${hex.replaceFirst('#', '')}', radix: 16));
Color withAlpha(Color c, double a) => c.withValues(alpha: a);

/// Motion tokens: one curve, a few durations (src/components/motion.tsx).
const ease = Cubic(0.2, 0, 0, 1);

class PaletteScope extends InheritedWidget {
  const PaletteScope({super.key, required this.palette, required super.child});
  final Palette palette;
  static Palette of(BuildContext c) =>
      c.dependOnInheritedWidgetOfExactType<PaletteScope>()?.palette ??
      lightColors;
  @override
  bool updateShouldNotify(PaletteScope old) => old.palette != palette;
}

Palette pal(BuildContext c) => PaletteScope.of(c);

/// Text styles of the RN `Type` table.
class TypeStyle {
  const TypeStyle(
    this.size,
    this.weight, {
    this.spacing = 0,
    this.upper = false,
    this.tnum = false,
  });
  final double size;
  final int weight;
  final double spacing;
  final bool upper;
  final bool tnum;
}

class Ty {
  static const largeTitle = TypeStyle(34, 800);
  static const title = TypeStyle(28, 800);
  static const stat = TypeStyle(26, 800, tnum: true);
  static const headline = TypeStyle(20, 800);
  static const heading = TypeStyle(17, 700);
  static const button = TypeStyle(16, 700);
  static const body = TypeStyle(15, 600);
  static const bodyStrong = TypeStyle(15, 700, tnum: true);
  static const label = TypeStyle(14, 600);
  static const overline = TypeStyle(13, 600, spacing: 0.4, upper: true);
  static const note = TypeStyle(13, 500);
  static const caption = TypeStyle(12, 600);
  static const micro = TypeStyle(10, 600, tnum: true);
  static const all = [
    largeTitle,
    title,
    stat,
    headline,
    heading,
    button,
    body,
    bodyStrong,
    label,
    overline,
    note,
    caption,
    micro,
  ];
}
