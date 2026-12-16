// RN text and Pressable semantics in Flutter (from examples/streakly-flutter/lib/ui.dart).
// Needs `Ty`/`TypeStyle`/`pal` from your theme file (examples/streakly-flutter/lib/theme.dart) and MainActivity.kt's `metrics` channel.
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'theme.dart';


const platform = MethodChannel('dev.rewriteanything/platform');

/// Android's own line box for a font size and weight (`Paint.fontMetricsInt`), asked once per style over a platform
/// channel. React Native lays text out in that box; Flutter uses the font's ascent and descent, which differ by a few
/// pixels. Until the answer arrives (one frame) text uses Flutter's natural box and the tree rebuilds once.
class RNMetrics {
  static final _cache = <(int, int), List<int>>{};
  static final _pending = <(int, int)>{};
  static final version = ValueNotifier<int>(0);

  /// [top, ascent, descent, bottom] in px, or null while the platform has not answered yet.
  static List<int>? lookup(int sizePx, int weight) {
    final k = (sizePx, weight);
    final v = _cache[k];
    if (v == null && _pending.add(k)) {
      _fetch(k);
    }
    return v;
  }

  static Future<void> _fetch((int, int) k) async {
    try {
      final r = await platform.invokeListMethod<int>('metrics', {'sizePx': k.$1.toDouble(), 'weight': k.$2});
      if (r != null && r.length == 4) {
        _cache[k] = r;
        version.value++;
      }
    } on MissingPluginException {
      // not on Android (tests): keep Flutter's natural box
    }
  }

  static Future<void> preload(double dpr) async {
    await Future.wait([
      for (final t in Ty.all) _fetch(((t.size * dpr).ceil(), t.weight)),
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

  @override
  Widget build(BuildContext context) {
    final dpr = MediaQuery.devicePixelRatioOf(context);
    final scaler = MediaQuery.textScalerOf(context);
    final w = weight ?? variant.weight;
    // RN rounds the font size up to a whole pixel (ReactBaseTextShadowNode: ceil(toPixelFromSP)).
    final sizePx = (scaler.scale(size ?? variant.size) * dpr).ceil();
    final fs = sizePx / dpr;
    final m = RNMetrics.lookup(sizePx, w);
    final fw = FontWeight.values[(w ~/ 100) - 1];
    final base = TextStyle(
      color: color ?? pal(context).text,
      fontSize: fs,
      fontWeight: fw,
      letterSpacing: spacing ?? variant.spacing,
      fontFeatures: variant.tnum ? const [FontFeature.tabularFigures()] : null,
      // no Material theme: no underline, no inherited family
      decoration: TextDecoration.none,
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
        );
    if (m == null) return label(base);
    final top = m[0], ascent = m[1], descent = m[2], bottom = m[3];
    // Emoji and symbol glyphs come from fallback fonts whose metrics grow the line (RN does the same):
    // keep the natural line, but never shorter than the font's RN line box.
    final natural = lineHeight == null && text.runes.any((r) => r > 0x2000);
    final int box;
    final int baseline; // px from the top of the line box to the baseline, as RN (CustomLineHeightSpan) places it
    if (lineHeight != null) {
      box = (lineHeight! * dpr).ceil();
      if (descent > box) {
        baseline = box - descent;
      } else if (-ascent + descent > box) {
        baseline = box - descent;
      } else if (-top + bottom > box) {
        baseline = -ascent;
      } else if (-top + descent > box) {
        baseline = box - bottom;
      } else {
        baseline = -top + ((box - (bottom - top)) / 2).ceil();
      }
    } else {
      box = bottom - top;
      baseline = -top;
    }
    if (natural) {
      return ConstrainedBox(constraints: BoxConstraints(minHeight: box / dpr), child: label(base));
    }
    final (a, d) = _natural(fs, w);
    final styled = base.copyWith(height: (box / dpr) / fs, leadingDistribution: TextLeadingDistribution.even);
    // Flutter puts the baseline at (box - (a + d)) / 2 + a; RN wants `baseline`: shift the paint, not the layout.
    final flutterBaseline = ((box / dpr) - (a + d)) / 2 + a;
    final shift = baseline / dpr - flutterBaseline;
    return Transform.translate(offset: Offset(0, shift), child: label(styled));
  }
}

/// Spaces [children] like Yoga's `gap`.
List<Widget> gap(List<Widget> children, double g, {Axis axis = Axis.vertical}) => [
      for (var i = 0; i < children.length; i++) ...[
        if (i > 0) SizedBox(width: axis == Axis.horizontal ? g : 0, height: axis == Axis.vertical ? g : 0),
        children[i],
      ],
    ];

/// Tappable without feedback (RN Pressable has none unless styled). `label`: an accessible RN Pressable is exposed as
/// one element whose label joins its child texts with ", "; do the same.
Widget tap(Widget child, {VoidCallback? onTap, String? label, bool enabled = true}) {
  final g = GestureDetector(behavior: HitTestBehavior.opaque, onTap: enabled ? onTap : null, child: child);
  if (label == null) return g;
  return Semantics(container: true, button: onTap != null && enabled, label: label, excludeSemantics: true, child: g);
}

Widget semanticLabel(String label, Widget child) =>
    Semantics(container: true, label: label, excludeSemantics: true, child: child);

