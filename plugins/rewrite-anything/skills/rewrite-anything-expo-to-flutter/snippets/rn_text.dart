// RN text and Pressable semantics in Flutter (from examples/streakly-flutter/lib/ui.dart).
// Needs `Ty`/`TypeStyle`/`pal` from your theme file (examples/streakly-flutter/lib/theme.dart) and MainActivity.kt's `textBox` channel.
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'theme.dart';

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

/// Tappable without feedback (RN Pressable has none unless styled). `label`: an accessible RN Pressable is exposed as
/// one element whose label joins its child texts with ", "; do the same.
Widget tap(Widget child, {VoidCallback? onTap, String? label, bool enabled = true}) {
  final g = GestureDetector(behavior: HitTestBehavior.opaque, onTap: enabled ? onTap : null, child: child);
  if (label == null) return g;
  return Semantics(container: true, button: onTap != null && enabled, label: label, child: g);
}

Widget semanticLabel(String label, Widget child) =>
    Semantics(container: true, label: label, excludeSemantics: true, child: child);
