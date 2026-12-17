import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'model.dart';
import 'rn_text.dart';
import 'rn_view.dart';
import 'theme.dart';

export 'rn_text.dart' show RNMetrics, platform, tap;
export 'rn_view.dart';

// Port of src/components/ui.tsx, motion.tsx (press feedback is a plain tap) and src/constants/styles.ts.
// Layout is `RNView` (Yoga's flexbox and pixel rounding, lib/rn_view.dart), text is `RNText` (lib/rn_text.dart).

/// Themed text: a type style + a theme colour (or an explicit [color]).
/// `lineHeight` is RN's exact line box in dp; without it the font's own RN line box is used.
class Txt extends StatelessWidget {
  const Txt(
    this.text, {
    super.key,
    this.variant = Ty.body,
    this.color,
    this.align,
    this.maxLines,
    this.size,
    this.lineHeight,
    this.weight,
    this.upper,
    this.spacing,
    this.flex,
    this.shrink,
    this.margin,
    this.alignSelf,
    this.width,
  });
  final String text;
  final TypeStyle variant;
  final Color? color;
  final TextAlign? align;
  final int? maxLines;
  final double? size, lineHeight, spacing, flex, width;
  final int? weight;
  final bool? upper, shrink;
  final EdgeInsets? margin;
  final RNAlign? alignSelf;

  @override
  Widget build(BuildContext context) => RNText(
    (upper ?? variant.upper) ? text.toUpperCase() : text,
    size: size ?? variant.size,
    weight: weight ?? variant.weight,
    color: color ?? pal(context).text,
    letterSpacing: spacing ?? variant.spacing,
    tabular: variant.tnum,
    align: align,
    maxLines: maxLines,
    lineHeight: lineHeight,
    flex: flex,
    shrink: shrink,
    margin: margin,
    alignSelf: alignSelf,
    width: width,
  );
}

/// Vertical page with the standard padding, spacing and max width (`PageScroll` in ui.tsx).
class PageScroll extends StatelessWidget {
  const PageScroll({super.key, required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => RNScroll(
    child: RNView(
      maxWidth: 800,
      gap: Spacing.three,
      padding: const EdgeInsets.fromLTRB(
        Spacing.three,
        Spacing.three,
        Spacing.three,
        Spacing.six,
      ),
      children: children,
    ),
  );
}

/// Rounded surface used everywhere.
class Card extends StatelessWidget {
  const Card({
    super.key,
    required this.children,
    this.background,
    this.padding = const EdgeInsets.all(cardPadding),
    this.spacing = 0,
    this.cross = RNAlign.stretch,
    this.flex,
    this.justify = RNJustify.start,
  });
  final List<Widget> children;
  final Color? background;
  final EdgeInsets padding;
  final double spacing;
  final RNAlign cross;
  final RNJustify justify;
  final double? flex;
  @override
  Widget build(BuildContext context) => RNView(
    padding: padding,
    gap: spacing,
    align: cross,
    justify: justify,
    flex: flex,
    // iOS: the original's cards use `borderCurve: 'continuous'` (the iOS corner curve), not a circular arc
    decoration: defaultTargetPlatform == TargetPlatform.iOS
        ? ShapeDecoration(
            color: background ?? pal(context).backgroundElement,
            shape: RoundedSuperellipseBorder(
              borderRadius: BorderRadius.circular(cardRadius),
            ),
          )
        : BoxDecoration(
            color: background ?? pal(context).backgroundElement,
            borderRadius: BorderRadius.circular(cardRadius),
          ),
    children: children,
  );
}

class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Txt(
    text,
    variant: Ty.overline,
    color: pal(context).textSecondary,
    margin: const EdgeInsets.only(bottom: Spacing.two),
  );
}

/// A round view: fixed size, centred content (`Common.circle`).
class RNCircle extends StatelessWidget {
  const RNCircle({
    super.key,
    required this.size,
    this.color,
    this.border,
    this.borderWidth = 0,
    this.child,
  });
  final double size, borderWidth;
  final Color? color, border;
  final Widget? child;
  @override
  Widget build(BuildContext context) => RNView(
    width: size,
    height: size,
    align: RNAlign.center,
    justify: RNJustify.center,
    borderWidth: borderWidth,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: color,
      border: borderWidth > 0
          ? Border.all(
              color: border ?? const Color(0x00000000),
              width: borderWidth,
            )
          : null,
    ),
    children: [?child],
  );
}

class IconBubble extends StatelessWidget {
  const IconBubble(this.icon, this.color, {super.key, this.size = 48});
  final String icon;
  final Color color;
  final double size;
  @override
  Widget build(BuildContext context) => RNCircle(
    size: size,
    color: withAlpha(color, alphaSoft),
    child: Txt(icon, size: size * 0.48, weight: 400),
  );
}

Widget semanticLabel(String label, Widget child) => Semantics(
  container: true,
  label: label,
  excludeSemantics: true,
  child: child,
);

/// Full-width pill button: `solid` (accent fill) or `soft` (tinted).
class PrimaryButton extends StatelessWidget {
  const PrimaryButton(
    this.label,
    this.onPress, {
    super.key,
    this.color,
    this.disabled = false,
    this.solid = true,
  });
  final String label;
  final VoidCallback onPress;
  final Color? color;
  final bool disabled, solid;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final accent = color ?? p.tint;
    return Opacity(
      opacity: disabled ? 0.4 : 1,
      child: tap(
        TweenAnimationBuilder<Color?>(
          tween: ColorTween(end: solid ? accent : withAlpha(accent, alphaSoft)),
          duration: const Duration(milliseconds: 200),
          curve: ease,
          builder: (_, c, child) => RNView(
            height: 52,
            align: RNAlign.center,
            justify: RNJustify.center,
            decoration: BoxDecoration(
              color: c,
              borderRadius: BorderRadius.circular(26),
            ),
            children: [child!],
          ),
          child: Txt(
            label,
            variant: Ty.button,
            color: solid ? p.onAccent : accent,
          ),
        ),
        onTap: onPress,
        enabled: !disabled,
      ),
    );
  }
}

/// Circular icon button (back, calendar arrows, remove).
class RoundButton extends StatelessWidget {
  const RoundButton(
    this.glyph,
    this.onPress, {
    super.key,
    this.description,
    this.size = 40,
    this.glyphSize,
    this.background,
    this.disabled = false,
    this.plain = false,
  });
  final String glyph;
  final VoidCallback onPress;
  final String? description;
  final double size;
  final double? glyphSize;
  final Color? background;
  final bool disabled, plain;
  @override
  Widget build(BuildContext context) {
    final gs = glyphSize ?? (size * 0.65).roundToDouble();
    return Opacity(
      opacity: disabled ? 0.3 : 1,
      child: tap(
        RNCircle(
          size: size,
          color: plain ? null : (background ?? pal(context).backgroundElement),
          child: Txt(
            glyph,
            size: gs,
            lineHeight: gs + 2,
          ),
        ),
        onTap: onPress,
        label: description,
        enabled: !disabled,
      ),
    );
  }
}

/// Round check: empty ring, or a filled accent circle with a check mark.
class CheckButton extends StatelessWidget {
  const CheckButton({
    super.key,
    required this.done,
    required this.color,
    required this.onPress,
  });
  final bool done;
  final Color color;
  final VoidCallback onPress;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    // iOS: RN's accessible card hides its children, so the check is part of the card's label (HabitCard), not an element
    final ios = defaultTargetPlatform == TargetPlatform.iOS;
    final button = tap(
      TweenAnimationBuilder<Color?>(
        tween: ColorTween(end: done ? color : p.textMuted),
        duration: const Duration(milliseconds: 200),
        curve: ease,
        builder: (_, border, child) => RNCircle(
          size: 40,
          color: done ? color : null,
          border: border ?? p.textMuted,
          borderWidth: 2,
          child: child,
        ),
        child: done
            ? Txt('✓', color: p.onAccent, size: 20, lineHeight: 22, weight: 800)
            : null,
      ),
      onTap: onPress,
      label: done && !ios ? '✓' : null,
    );
    return ios ? ExcludeSemantics(child: button) : button;
  }
}

/// Segmented control with a pill that slides to the selected option.
class Segmented<T> extends StatelessWidget {
  const Segmented({
    super.key,
    required this.options,
    required this.value,
    required this.onChange,
    this.color,
  });
  final List<(T, String)> options;
  final T value;
  final ValueChanged<T> onChange;
  final Color? color;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final index = math.max(0, options.indexWhere((o) => o.$1 == value));
    return TweenAnimationBuilder<double>(
      tween: Tween(end: index / options.length),
      duration: const Duration(milliseconds: 260),
      curve: ease,
      builder: (context, slide, _) => RNView(
        row: true,
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: p.backgroundSelected,
          borderRadius: BorderRadius.circular(40),
        ),
        children: [
          // the pill: absolute, 4 dp from the top, bottom and left, one segment wide, moved by a translation
          RNItem(
            absolute: true,
            top: 4,
            bottom: 4,
            left: 4,
            leftFraction: slide,
            widthFraction: 1 / options.length,
            child: IgnorePointer(
              child: RNView(
                decoration: BoxDecoration(
                  color: color ?? p.tint,
                  borderRadius: BorderRadius.circular(17),
                ),
              ),
            ),
          ),
          for (final (v, label) in options)
            tap(
              RNView(
                flex: 1,
                height: 34,
                align: RNAlign.center,
                justify: RNJustify.center,
                children: [
                  Txt(
                    label,
                    variant: Ty.label,
                    color: v == value ? p.onAccent : p.text,
                  ),
                ],
              ),
              onTap: () => onChange(v),
              label: label,
            ),
        ],
      ),
    );
  }
}

/// Seven round day toggles, Monday first.
class WeekdayPicker extends StatelessWidget {
  const WeekdayPicker({
    super.key,
    required this.value,
    required this.onChange,
    this.color,
  });
  final List<int> value;
  final ValueChanged<List<int>> onChange;
  final Color? color;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final accent = color ?? p.tint;
    return RNView(
      row: true,
      justify: RNJustify.spaceBetween,
      children: [
        for (final d in weekOrder)
          tap(
            TweenAnimationBuilder<Color?>(
              tween: ColorTween(
                end: value.contains(d) ? accent : p.backgroundSelected,
              ),
              duration: const Duration(milliseconds: 200),
              curve: ease,
              builder: (_, c, child) =>
                  RNCircle(size: 38, color: c, child: child),
              child: Txt(
                weekdayLetter[d],
                variant: Ty.label,
                color: value.contains(d) ? p.onAccent : p.text,
              ),
            ),
            onTap: () => onChange(
              value.contains(d)
                  ? [...value.where((x) => x != d)]
                  : [...value, d],
            ),
          ),
      ],
    );
  }
}

/// RN's Android `Switch` is an AppCompat `SwitchCompat`; Flutter has no widget with that shape, so the port draws it.
/// Geometry measured on the emulator (Pixel 6 profile, 2.625 px per dp) from the original's pixels: the view is 46.5 x 31 dp;
/// the track is 14 dp high and starts 11.8 dp from the view's left edge; the 20 dp thumb sits 23.2 dp from it when checked
/// (SwitchCompat's 36 dp track and 20 dp thumb, trimmed by its padding); the checked track is the `trackColor`, the thumb the
/// app accent (#008275), with a small shadow.
class RNSwitch extends StatelessWidget {
  const RNSwitch({
    super.key,
    required this.checked,
    required this.onChange,
    required this.trackColor,
  });
  final bool checked;
  final ValueChanged<bool> onChange;
  final Color trackColor;

  static const _viewW = 46.5,
      _viewH = 31.0,
      _trackLeft = 11.8,
      _trackW = 30.5,
      _trackH = 14.0,
      _thumb = 20.0,
      _thumbOn = 23.2;

  @override
  Widget build(BuildContext context) {
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      return _IosSwitch(checked: checked, onChange: onChange, trackColor: trackColor);
    }
    return Semantics(
      container: true,
      toggled: checked,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => onChange(!checked),
        child: TweenAnimationBuilder<double>(
          tween: Tween(end: checked ? 1 : 0),
          duration: const Duration(milliseconds: 200),
          curve: ease,
          builder: (_, t, _) => RNView(
            width: _viewW,
            height: _viewH,
            children: [
              RNItem(
                absolute: true,
                left: _trackLeft,
                top: (_viewH - _trackH) / 2,
                width: _trackW,
                height: _trackH,
                child: RNView(
                  decoration: BoxDecoration(
                    color: Color.lerp(const Color(0x4D000000), trackColor, t),
                    borderRadius: BorderRadius.circular(_trackH / 2),
                  ),
                ),
              ),
              RNItem(
                absolute: true,
                left: _trackLeft + (_thumbOn - _trackLeft) * t,
                top: (_viewH - _thumb) / 2,
                width: _thumb,
                height: _thumb,
                child: RNView(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Color.lerp(
                      const Color(0xFFECECEC),
                      const Color(0xFF008275),
                      t,
                    ),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x40000000),
                        blurRadius: 3,
                        offset: Offset(0, 1),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// RN's iOS `Switch` is a `UISwitch` (63 x 28 pt on iOS 26) in a box 2 pt wider; the port embeds the real one (platform view
/// `rwa/switch`, RwaChannels.swift) so its pixels are the original's. Taps are handled by the UISwitch itself.
class _IosSwitch extends StatefulWidget {
  const _IosSwitch({
    required this.checked,
    required this.onChange,
    required this.trackColor,
  });
  final bool checked;
  final ValueChanged<bool> onChange;
  final Color trackColor;

  @override
  State<_IosSwitch> createState() => _IosSwitchState();
}

class _IosSwitchState extends State<_IosSwitch> {
  MethodChannel? _channel;

  @override
  void didUpdateWidget(_IosSwitch old) {
    super.didUpdateWidget(old);
    if (old.checked != widget.checked) _channel?.invokeMethod<void>('set', widget.checked);
  }

  void _created(int id) {
    final c = MethodChannel('rwa/switch_$id');
    c.setMethodCallHandler((call) async {
      if (call.method == 'changed') widget.onChange(call.arguments as bool);
    });
    _channel = c;
  }

  @override
  Widget build(BuildContext context) => RNView(
    width: 63,
    height: 28,
    children: [
      RNItem(
        absolute: true,
        // calibrated on the original (iPhone 16, 3x, iOS 26.5, Settings): the box is 63 pt wide, as the original's frame says, and
        // RN draws the UISwitch 11 px (11 / 3 pt) above where the row centres it
        left: 0,
        top: -11 / 3,
        width: 63,
        height: 28,
        child: UiKitView(
          viewType: 'rwa/switch',
          creationParams: {
            'checked': widget.checked,
            'tint': widget.trackColor.toARGB32(),
          },
          creationParamsCodec: const StandardMessageCodec(),
          onPlatformViewCreated: _created,
        ),
      ),
    ],
  );
}

/// iOS only: paints [child] [px] device pixels to the right (negative = left) of where the layout puts it. For offsets
/// measured on the original that the layout rules do not explain; say where each one comes from at the call site.
Widget iosNudge(BuildContext context, double px, Widget child) =>
    defaultTargetPlatform == TargetPlatform.iOS
    ? Transform.translate(
        offset: Offset(px / MediaQuery.devicePixelRatioOf(context), 0),
        child: child,
      )
    : child;

/// `StyleSheet.hairlineWidth` rule between rows: one device pixel, 8 dp above and below.
class Divider extends StatelessWidget {
  const Divider({super.key});
  @override
  Widget build(BuildContext context) => RNView(
    height: rnHairline(context),
    margin: const EdgeInsets.symmetric(vertical: Spacing.two),
    decoration: BoxDecoration(color: pal(context).backgroundSelected),
  );
}
