import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'model.dart';
import 'theme.dart';

// Port of src/components/ui.tsx, motion.tsx (press feedback is a plain tap) and src/constants/styles.ts.

const platform = MethodChannel('dev.rewriteanything/platform');

/// The box React Native gives one line of text, asked from Android itself: `android.text.StaticLayout` with RN's
/// settings and `CustomLineHeightSpan` (see `textBox` in MainActivity.kt) returns the line height and the baseline in px.
/// Flutter uses the font's ascent and descent, which differ by a few pixels, and it does not know the fallback fonts of
/// emoji and symbols. The box of a plain string only depends on the font size, weight and `lineHeight`, so Latin text
/// asks once per style with a probe string; a string with emoji or symbols asks with itself. Until the answer arrives
/// (one frame) text uses Flutter's natural box and rebuilds when it does (`version`).
class RNMetrics {
  static final _cache = <(String, int, int, int), List<int>>{};
  static final _pending = <(String, int, int, int)>{};
  static final version = ValueNotifier<int>(0);

  /// [height, baseline] in px, or null while the platform has not answered yet.
  static List<int>? lookup(String probe, int sizePx, int weight, int lineHeightPx) {
    final k = (probe, sizePx, weight, lineHeightPx);
    final v = _cache[k];
    if (v == null && _pending.add(k)) {
      _fetch(k);
    }
    return v;
  }

  static Future<void> _fetch((String, int, int, int) k) async {
    try {
      final r = await platform.invokeListMethod<int>('textBox', {
        'text': k.$1,
        'sizePx': k.$2.toDouble(),
        'weight': k.$3,
        'lineHeightPx': k.$4.toDouble(),
      });
      if (r != null && r.length == 2) {
        _cache[k] = r;
        version.value++;
      }
    } on MissingPluginException {
      // not on Android (tests): keep Flutter's natural box
    }
  }

  static Future<void> preload(double dpr) async {
    await Future.wait([
      for (final t in Ty.all) _fetch(('A', (t.size * dpr).ceil(), t.weight, 0)),
    ]);
  }
}

final _flutterBox = <(double, int), (double, double)>{};

/// Flutter's own ascent and descent (logical px) for a size and weight, measured once.
(double, double) _natural(double fontSize, int weight) {
  return _flutterBox.putIfAbsent((fontSize, weight), () {
    final tp = TextPainter(
      text: TextSpan(text: 'A', style: TextStyle(fontSize: fontSize, fontWeight: FontWeight.values[(weight ~/ 100) - 1])),
      textDirection: TextDirection.ltr,
    )..layout();
    final m = tp.computeLineMetrics().first;
    tp.dispose();
    return (m.ascent, m.descent);
  });
}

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
  });
  final String text;
  final TypeStyle variant;
  final Color? color;
  final TextAlign? align;
  final int? maxLines;
  final double? size, lineHeight, spacing;
  final int? weight;
  final bool? upper;

  // A `const Txt` is never rebuilt by its parents: listen for the platform's answers itself.
  @override
  Widget build(BuildContext context) =>
      ValueListenableBuilder<int>(valueListenable: RNMetrics.version, builder: (context, _, _) => _build(context));

  Widget _build(BuildContext context) {
    final dpr = MediaQuery.devicePixelRatioOf(context);
    final scaler = MediaQuery.textScalerOf(context);
    final w = weight ?? variant.weight;
    // RN rounds the font size up to a whole pixel (ReactBaseTextShadowNode: ceil(toPixelFromSP)).
    final sizePx = (scaler.scale(size ?? variant.size) * dpr).ceil();
    final fs = sizePx / dpr;
    final fw = FontWeight.values[(w ~/ 100) - 1];
    final base = TextStyle(
      color: color ?? pal(context).text,
      fontSize: fs,
      fontWeight: fw,
      letterSpacing: spacing ?? variant.spacing,
      fontFeatures: variant.tnum ? const [FontFeature.tabularFigures()] : null,
      // no Material theme: no underline, no inherited family
      decoration: TextDecoration.none,
      // U+2699 has a colour emoji in Android's fallback chain; RN draws the monochrome symbol glyph
      fontFamilyFallback: text.contains('\u2699') ? const ['Noto Sans Symbols', 'Noto Sans Symbols 2'] : null,
    );
    final shown = (upper ?? variant.upper) ? text.toUpperCase() : text;
    Widget label(TextStyle s) => Text(
          shown,
          style: s,
          textAlign: align,
          maxLines: maxLines,
          overflow: maxLines == null ? TextOverflow.clip : TextOverflow.ellipsis,
          textScaler: TextScaler.noScaling,
          textHeightBehavior: const TextHeightBehavior(),
          // a fixed line box, whatever fallback font a glyph comes from (RN's CustomLineHeightSpan does the same)
          strutStyle: s.height == null
              ? null
              : StrutStyle(
                  fontSize: s.fontSize,
                  fontWeight: s.fontWeight,
                  height: s.height,
                  leadingDistribution: TextLeadingDistribution.even,
                  forceStrutHeight: true,
                ),
        );
    // Emoji and symbol glyphs come from fallback fonts whose metrics grow the line (RN does the same): measure the
    // string itself; plain text only depends on size, weight and lineHeight.
    final symbols = text.runes.any((r) => r > 0x2000);
    final lineHeightPx = lineHeight == null ? 0 : (lineHeight! * dpr).ceil();
    final t = RNMetrics.lookup(symbols ? shown : 'A', sizePx, w, lineHeightPx);
    if (t == null) return _leaf(shown, label(base));
    final box = t[0]; // px
    final baseline = t[1]; // px from the top of the line box to the baseline, as RN places it
    final (a, d) = _natural(fs, w);
    final styled = base.copyWith(height: (box / dpr) / fs, leadingDistribution: TextLeadingDistribution.even);
    // Flutter puts the baseline at (box - (a + d)) / 2 + a; RN wants `baseline`: shift the paint, not the layout.
    final flutterBaseline = ((box / dpr) - (a + d)) / 2 + a;
    var shift = baseline / dpr - flutterBaseline;
    if (!shift.isFinite) {
      // never feed a NaN into a transform: the layer is rejected and the whole page disappears
      debugPrint('RWA_NONFINITE text="$text" fs=$fs box=$box baseline=$baseline a=$a d=$d dpr=$dpr');
      shift = 0;
    }
    return _leaf(shown, Snapped(child: Transform.translate(offset: Offset(0, shift), child: label(styled))));
  }

  /// One accessibility element per text, framed like the RN Text view (outside the paint shift).
  Widget _leaf(String shown, Widget child) =>
      Semantics(container: true, label: shown, excludeSemantics: true, child: child);
}

/// Paints its child with its origin moved to a whole device pixel. Yoga rounds every box to the pixel grid; Flutter lays
/// out in fractional dp, and text drawn at a fractional pixel is rasterised differently from RN's. Layout and semantics
/// bounds keep their fractional values: only the paint moves (half a pixel at most).
class Snapped extends SingleChildRenderObjectWidget {
  const Snapped({super.key, super.child});
  @override
  RenderObject createRenderObject(BuildContext context) => _RenderSnapped(MediaQuery.devicePixelRatioOf(context));
  @override
  void updateRenderObject(BuildContext context, _RenderSnapped renderObject) =>
      renderObject.dpr = MediaQuery.devicePixelRatioOf(context);
}

class _RenderSnapped extends RenderProxyBox {
  _RenderSnapped(this.dpr);
  double dpr;
  @override
  void paint(PaintingContext context, Offset offset) {
    final c = child;
    if (c == null) return;
    // global coordinates are logical px, or device px when the root transform is included: normalise either way
    final t = getTransformTo(null);
    final g = MatrixUtils.transformPoint(t, Offset.zero);
    final px = g * (dpr / t.getMaxScaleOnAxis());
    final adj = Offset(px.dx.roundToDouble() - px.dx, px.dy.roundToDouble() - px.dy) / dpr;
    context.paintChild(c, offset + adj);
  }
}

/// A `Container` whose background, border and shadow are drawn on whole device pixels like Yoga lays boxes out: each edge
/// is rounded in device pixels, so the size is `round(right) - round(left)`. Layout is untouched.
class Box extends StatelessWidget {
  const Box({super.key, this.width, this.height, this.alignment, this.padding, this.decoration, this.color, this.child});
  final double? width, height;
  final AlignmentGeometry? alignment;
  final EdgeInsetsGeometry? padding;
  final BoxDecoration? decoration;
  final Color? color;
  final Widget? child;
  @override
  Widget build(BuildContext context) {
    final c = Container(width: width, height: height, alignment: alignment, padding: padding, child: child);
    final d = decoration ?? (color == null ? null : BoxDecoration(color: color));
    return d == null ? c : Deco(decoration: d, child: c);
  }
}

/// `DecoratedBox` with the same pixel rounding as [Box].
class Deco extends SingleChildRenderObjectWidget {
  const Deco({super.key, required this.decoration, super.child});
  final BoxDecoration decoration;
  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderDeco(decoration, MediaQuery.devicePixelRatioOf(context));
  @override
  void updateRenderObject(BuildContext context, _RenderDeco renderObject) => renderObject
    ..decoration = decoration
    ..dpr = MediaQuery.devicePixelRatioOf(context);
}

class _RenderDeco extends RenderProxyBox {
  _RenderDeco(this._decoration, this.dpr);
  BoxDecoration _decoration;
  double dpr;
  BoxPainter? _painter;

  set decoration(BoxDecoration d) {
    if (d == _decoration) return;
    _decoration = d;
    _painter?.dispose();
    _painter = null;
    markNeedsPaint();
  }

  @override
  void dispose() {
    _painter?.dispose();
    super.dispose();
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final t = getTransformTo(null);
    final k = dpr / t.getMaxScaleOnAxis();
    final tl = MatrixUtils.transformPoint(t, Offset.zero) * k;
    final br = MatrixUtils.transformPoint(t, size.bottomRight(Offset.zero)) * k;
    final l = tl.dx.roundToDouble(), tp = tl.dy.roundToDouble();
    final r = br.dx.roundToDouble(), b = br.dy.roundToDouble();
    _painter ??= _decoration.createBoxPainter(markNeedsPaint);
    _painter!.paint(
      context.canvas,
      offset + Offset(l - tl.dx, tp - tl.dy) / dpr,
      ImageConfiguration(size: Size((r - l) / dpr, (b - tp) / dpr)),
    );
    super.paint(context, offset);
  }
}

/// Spaces [children] like Yoga's `gap`.
List<Widget> gap(List<Widget> children, double g, {Axis axis = Axis.vertical}) => [
      for (var i = 0; i < children.length; i++) ...[
        if (i > 0) SizedBox(width: axis == Axis.horizontal ? g : 0, height: axis == Axis.vertical ? g : 0),
        children[i],
      ],
    ];

/// Vertical page with the standard padding, spacing and max width.
class PageScroll extends StatelessWidget {
  const PageScroll({super.key, required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        child: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 800),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.three, Spacing.three, Spacing.three, Spacing.six),
              // Yoga's default is alignItems: stretch; Flutter's Column centres. Say it.
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: gap(children, Spacing.three)),
            ),
          ),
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
    this.cross = CrossAxisAlignment.stretch,
  });
  final List<Widget> children;
  final Color? background;
  final EdgeInsets padding;
  final double spacing;
  final CrossAxisAlignment cross;
  @override
  Widget build(BuildContext context) => Deco(
        decoration: BoxDecoration(
          color: background ?? pal(context).backgroundElement,
          borderRadius: BorderRadius.circular(cardRadius),
        ),
        child: Padding(
          padding: padding,
          child: Column(crossAxisAlignment: cross, children: gap(children, spacing)),
        ),
      );
}

class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: Spacing.two),
        child: Txt(text, variant: Ty.overline, color: pal(context).textSecondary),
      );
}

class IconBubble extends StatelessWidget {
  const IconBubble(this.icon, this.color, {super.key, this.size = 48});
  final String icon;
  final Color color;
  final double size;
  @override
  Widget build(BuildContext context) => Box(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(shape: BoxShape.circle, color: withAlpha(color, alphaSoft)),
        child: Txt(icon, size: size * 0.48, weight: 400),
      );
}

/// Tappable without feedback (RN Pressable has none unless styled). `label`: an accessible RN Pressable is exposed as
/// one element whose label joins its child texts with ", "; do the same.
Widget tap(Widget child, {VoidCallback? onTap, String? label, bool enabled = true}) {
  final g = GestureDetector(behavior: HitTestBehavior.opaque, onTap: enabled ? onTap : null, child: child);
  if (label == null) return g;
  return Semantics(container: true, button: onTap != null && enabled, label: label, child: g);
}

Widget semanticLabel(String label, Widget child) =>
    Semantics(container: true, label: label, excludeSemantics: true, child: child);

/// Full-width pill button: `solid` (accent fill) or `soft` (tinted).
class PrimaryButton extends StatelessWidget {
  const PrimaryButton(this.label, this.onPress, {super.key, this.color, this.disabled = false, this.solid = true});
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
          builder: (_, c, child) => Box(
            height: 52,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(26)),
            child: child,
          ),
          child: Txt(label, variant: Ty.button, color: solid ? p.onAccent : accent),
        ),
        onTap: onPress,
        enabled: !disabled,
      ),
    );
  }
}

/// Circular icon button (back, calendar arrows, remove).
class RoundButton extends StatelessWidget {
  const RoundButton(this.glyph, this.onPress,
      {super.key, this.description, this.size = 40, this.glyphSize, this.background, this.disabled = false, this.plain = false});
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
        Box(
          width: size,
          height: size,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, color: plain ? null : (background ?? pal(context).backgroundElement)),
          child: Txt(glyph, size: gs, lineHeight: gs + 2),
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
  const CheckButton({super.key, required this.done, required this.color, required this.onPress});
  final bool done;
  final Color color;
  final VoidCallback onPress;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    return tap(
      TweenAnimationBuilder<Color?>(
        tween: ColorTween(end: done ? color : p.textMuted),
        duration: const Duration(milliseconds: 200),
        curve: ease,
        builder: (_, border, child) => Box(
          width: 40,
          height: 40,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: done ? color : null,
            border: Border.all(color: border ?? p.textMuted, width: 2),
          ),
          child: child,
        ),
        child: done ? Txt('✓', color: p.onAccent, size: 20, lineHeight: 22, weight: 800) : null,
      ),
      onTap: onPress,
      label: done ? '✓' : null,
    );
  }
}

/// Segmented control with a pill that slides to the selected option.
class Segmented<T> extends StatelessWidget {
  const Segmented({super.key, required this.options, required this.value, required this.onChange, this.color});
  final List<(T, String)> options;
  final T value;
  final ValueChanged<T> onChange;
  final Color? color;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final index = math.max(0, options.indexWhere((o) => o.$1 == value));
    return Box(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(color: p.backgroundSelected, borderRadius: BorderRadius.circular(40)),
      child: LayoutBuilder(builder: (context, c) {
        final segment = c.maxWidth / options.length;
        return SizedBox(
          height: 34,
          child: Stack(children: [
            AnimatedPositioned(
              duration: const Duration(milliseconds: 260),
              curve: ease,
              left: segment * index,
              width: segment,
              top: 0,
              height: 34,
              child: Deco(decoration: BoxDecoration(color: color ?? p.tint, borderRadius: BorderRadius.circular(17))),
            ),
            Row(children: [
              for (final (v, label) in options)
                Expanded(
                  child: tap(
                    Box(
                      height: 34,
                      alignment: Alignment.center,
                      child: Txt(label, variant: Ty.label, color: v == value ? p.onAccent : p.text),
                    ),
                    onTap: () => onChange(v),
                    label: label,
                  ),
                ),
            ]),
          ]),
        );
      }),
    );
  }
}

/// Seven round day toggles, Monday first.
class WeekdayPicker extends StatelessWidget {
  const WeekdayPicker({super.key, required this.value, required this.onChange, this.color});
  final List<int> value;
  final ValueChanged<List<int>> onChange;
  final Color? color;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final accent = color ?? p.tint;
    return Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
      for (final d in weekOrder)
        tap(
          TweenAnimationBuilder<Color?>(
            tween: ColorTween(end: value.contains(d) ? accent : p.backgroundSelected),
            duration: const Duration(milliseconds: 200),
            curve: ease,
            builder: (_, c, child) => Box(
              width: 38,
              height: 38,
              alignment: Alignment.center,
              decoration: BoxDecoration(shape: BoxShape.circle, color: c),
              child: child,
            ),
            child: Txt(weekdayLetter[d], variant: Ty.label, color: value.contains(d) ? p.onAccent : p.text),
          ),
          onTap: () => onChange(value.contains(d) ? [...value.where((x) => x != d)] : [...value, d]),
        ),
    ]);
  }
}

/// RN's Android `Switch` is an AppCompat SwitchCompat (36x14 dp track, 20 dp thumb). Flutter has no widget for it
/// that matches, so the port draws it (the Material 3 switch is a different shape).
class RNSwitch extends StatelessWidget {
  const RNSwitch({super.key, required this.checked, required this.onChange, required this.trackColor});
  final bool checked;
  final ValueChanged<bool> onChange;
  final Color trackColor;
  @override
  Widget build(BuildContext context) {
    // SwitchCompat: 36 dp track + 2 dp padding each side; thumb 20 dp; off track #000 at 30 %, thumb #ECECEC
    return Semantics(
      container: true,
      toggled: checked,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => onChange(!checked),
        // SwitchCompat is 46.5 dp wide; its height never decides the row (the text beside it is taller)
        child: SizedBox(
          width: 46.5,
          height: 31,
          child: Stack(alignment: Alignment.center, children: [
            Box(
              width: 36,
              height: 14,
              decoration: BoxDecoration(
                color: checked ? withAlpha(trackColor, 0.5) : const Color(0x4D000000),
                borderRadius: BorderRadius.circular(7),
              ),
            ),
            AnimatedAlign(
              duration: const Duration(milliseconds: 200),
              curve: ease,
              alignment: checked ? Alignment.centerRight : Alignment.centerLeft,
              child: Box(
                width: 20,
                height: 20,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: checked ? const Color(0xFF008275) : const Color(0xFFECECEC),
                  boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 2, offset: Offset(0, 1))],
                ),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class Divider extends StatelessWidget {
  const Divider({super.key});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: Spacing.two),
        child: Box(height: 0.5, color: pal(context).backgroundSelected),
      );
}
