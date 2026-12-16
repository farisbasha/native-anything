// RN `<Text>` in Flutter, as a leaf of an `RNView` (rn_view.dart). Needs MainActivity.kt's `textBox` channel.
//
// What RN does (react-native 0.88, `ReactAndroid/.../views/text/`): the font size is rounded UP to a whole pixel
// (`ReactBaseTextShadowNode`: ceil(toPixelFromSP)); the line box is the one of an `android.text.StaticLayout` with
// `includePad`, fallback line spacing and `CustomLineHeightSpan` (`textBox` returns its height and baseline in px); the
// measured width is `ceil(layout width)` (`TextLayoutManager.createLayout`); Yoga then rounds the text node's offset
// down and its size up (`PixelGrid.cpp`, see rn_view.dart).
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'rn_view.dart';

/// EXPERIMENT: text paint variant, set from the route query (?tv=N); 1 = control.
int rnTextVariant = 1;

const platform = MethodChannel('dev.rewriteanything/platform');

/// The box React Native gives one line of text, asked from Android itself: `android.text.StaticLayout` with RN's
/// settings and `CustomLineHeightSpan` (see `textBox` in MainActivity.kt) returns the line height and the baseline in px.
/// The box of a plain string only depends on the font size, weight and `lineHeight`, so Latin text asks once per style
/// with a probe string; a string with emoji or symbols asks with itself (their fallback fonts grow the line). Until the
/// answer arrives (one frame) text uses Flutter's natural box and rebuilds when it does (`version`).
class RNMetrics {
  static final _cache = <(String, int, int, int), List<int>>{};
  static final _pending = <(String, int, int, int)>{};
  static final version = ValueNotifier<int>(0);

  /// [height, baseline] in px, or null while the platform has not answered yet.
  static List<int>? lookup(
    String probe,
    int sizePx,
    int weight,
    int lineHeightPx,
  ) {
    final k = (probe, sizePx, weight, lineHeightPx);
    final v = _cache[k];
    if (v == null && _pending.add(k)) {
      _fetch(k);
    }
    return v;
  }

  static final _rasters = <String, _Raster?>{};

  /// The line as Android draws it (`renderText` in MainActivity.kt), or null until the platform has answered (or when there
  /// is no platform: tests).
  static _Raster? raster(String text, int sizePx, int weight, int lineHeightPx, double letterSpacingPx, bool tnum, int color) {
    final k = '$sizePx|$weight|$lineHeightPx|$letterSpacingPx|$tnum|$color|$text';
    if (_rasters.containsKey(k)) return _rasters[k];
    _rasters[k] = null;
    () async {
      try {
        final png = await platform.invokeMethod<Uint8List>('renderText', {
          'text': text,
          'sizePx': sizePx.toDouble(),
          'weight': weight,
          'lineHeightPx': lineHeightPx.toDouble(),
          'letterSpacingPx': letterSpacingPx,
          'tnum': tnum,
          'color': color,
        });
        if (png == null) return;
        final codec = await ui.instantiateImageCodec(png);
        final frame = await codec.getNextFrame();
        _rasters[k] = _Raster(frame.image);
        version.value++;
      } on MissingPluginException {
        // not on Android (tests): Flutter draws the text
      }
    }();
    return null;
  }

  /// Tests: fix an answer without a platform.
  static void debugSet(
    String probe,
    int sizePx,
    int weight,
    int lineHeightPx,
    int height,
    int baseline,
  ) {
    _cache[(probe, sizePx, weight, lineHeightPx)] = [height, baseline];
    version.value++;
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

  /// Ask for every (size dp, weight) style before `runApp`, so the first frame already has RN's boxes.
  static Future<void> preload(
    double dpr,
    Iterable<(double, int)> styles,
  ) async {
    await Future.wait([
      for (final (size, weight) in styles)
        _fetch(('A', (size * dpr).ceil(), weight, 0)),
    ]);
  }
}

class _Raster {
  const _Raster(this.image);
  final ui.Image image;
}

/// RN `<Text>`: [size] is the RN `fontSize` (sp), [lineHeight] the RN `lineHeight` (dp) or null for the font's own line.
class RNText extends StatelessWidget {
  /// Tests only: a font family for every text (flutter_test draws everything in Ahem unless you load a font).
  static String? debugFontFamily;

  const RNText(
    this.text, {
    super.key,
    required this.size,
    this.weight = 400,
    this.color = const Color(0xFF000000),
    this.letterSpacing = 0,
    this.tabular = false,
    this.align,
    this.maxLines,
    this.lineHeight,
    this.fontFamilyFallback,
    this.androidRaster,
    this.flex,
    this.shrink,
    this.margin,
    this.alignSelf,
    this.width,
  });
  final String text;
  final double size;
  final int weight;
  final Color color;
  final double letterSpacing;
  final bool tabular;
  final TextAlign? align;
  final int? maxLines;
  final double? lineHeight;
  final List<String>? fontFamilyFallback;

  /// Draw the line with Android's own text renderer (a bitmap from the `renderText` channel) instead of Flutter's: the default
  /// for strings with emoji or symbols, whose fallback fonts the two stacks resolve and rasterise differently.
  final bool? androidRaster;
  final double? flex, width;
  final bool? shrink;
  final EdgeInsets? margin;
  final RNAlign? alignSelf;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<int>(
    valueListenable: RNMetrics.version,
    builder: (context, _, _) => _build(context),
  );

  Widget _build(BuildContext context) {
    final dpr = MediaQuery.devicePixelRatioOf(context);
    final sizePx = (MediaQuery.textScalerOf(context).scale(size) * dpr).ceil();
    // Emoji and symbol glyphs come from fallback fonts whose metrics grow the line (RN does the same): measure the
    // string itself; plain text only depends on size, weight and lineHeight.
    final symbols = text.runes.any((r) => r > 0x2000);
    final lineHeightPx = lineHeight == null ? 0 : (lineHeight! * dpr).ceil();
    final t = RNMetrics.lookup(
      symbols ? text : 'A',
      sizePx,
      weight,
      lineHeightPx,
    );
    return _RNTextLeaf(
      text: text,
      dpr: dpr,
      sizePx: sizePx,
      weight: weight,
      color: color,
      letterSpacing: letterSpacing,
      tabular: tabular,
      align: align,
      maxLines: maxLines,
      boxPx: t?[0],
      baselinePx: t?[1],
      fontFamilyFallback: fontFamilyFallback,
      family: debugFontFamily,
      raster: (androidRaster ?? symbols)
          ? RNMetrics.raster(text, sizePx, weight, lineHeightPx, letterSpacing * dpr, tabular, color.toARGB32())
          : null,
      style: RNStyle(
        flex: flex,
        shrink: shrink,
        margin: margin,
        alignSelf: alignSelf,
        width: width,
      ),
    );
  }
}

class _RNTextLeaf extends LeafRenderObjectWidget {
  const _RNTextLeaf({
    required this.text,
    required this.dpr,
    required this.sizePx,
    required this.weight,
    required this.color,
    required this.letterSpacing,
    required this.tabular,
    required this.align,
    required this.maxLines,
    required this.boxPx,
    required this.baselinePx,
    required this.fontFamilyFallback,
    required this.family,
    required this.raster,
    required this.style,
  });
  final _Raster? raster;
  final String? family;
  final String text;
  final double dpr;
  final int sizePx, weight;
  final Color color;
  final double letterSpacing;
  final bool tabular;
  final TextAlign? align;
  final int? maxLines, boxPx, baselinePx;
  final List<String>? fontFamilyFallback;
  final RNStyle style;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      RenderRNText()._apply(this);
  @override
  void updateRenderObject(BuildContext context, RenderRNText renderObject) =>
      renderObject._apply(this);
}

class RenderRNText extends RenderBox with RNNode {
  String _text = '';
  double _dpr = 1;
  int _sizePx = 14, _weight = 400;
  Color _color = const Color(0xFF000000);
  double _letterSpacing = 0;
  bool _tabular = false;
  TextAlign? _align;
  int? _maxLines, _boxPx, _baselinePx;
  List<String>? _fallback;
  String? _family;
  _Raster? _raster;
  RNStyle _style = const RNStyle();
  TextPainter? _measurer, _painter;
  final _measured = <(double?, double?), Size>{};

  RenderRNText _apply(_RNTextLeaf w) {
    final layoutChanged =
        _text != w.text ||
        _dpr != w.dpr ||
        _sizePx != w.sizePx ||
        _weight != w.weight ||
        _letterSpacing != w.letterSpacing ||
        _tabular != w.tabular ||
        _maxLines != w.maxLines ||
        _boxPx != w.boxPx ||
        _align != w.align ||
        _family != w.family ||
        _raster != w.raster ||
        !listEquals(_fallback, w.fontFamilyFallback);
    final paintChanged = _color != w.color || _baselinePx != w.baselinePx;
    final styleChanged = _style != w.style;
    _text = w.text;
    _dpr = w.dpr;
    _sizePx = w.sizePx;
    _weight = w.weight;
    _color = w.color;
    _letterSpacing = w.letterSpacing;
    _tabular = w.tabular;
    _align = w.align;
    _maxLines = w.maxLines;
    _boxPx = w.boxPx;
    _baselinePx = w.baselinePx;
    _fallback = w.fontFamilyFallback;
    _family = w.family;
    _raster = w.raster;
    _style = w.style;
    if (layoutChanged || paintChanged) _dropPainters();
    if (layoutChanged || styleChanged) {
      _measured.clear();
      if (attached || parent != null) markNeedsLayout();
    } else if (paintChanged && attached) {
      markNeedsPaint();
    }
    return this;
  }

  void _dropPainters() {
    _measurer?.dispose();
    _painter?.dispose();
    _measurer = null;
    _painter = null;
  }

  @override
  void dispose() {
    _dropPainters();
    super.dispose();
  }

  @override
  RNStyle get rnStyle => _style;

  @override
  bool get rnIsText => true;

  @override
  bool get isRepaintBoundary => false;

  TextPainter _build() {
    final fs = _sizePx / _dpr;
    final box = _boxPx;
    final height = box == null ? null : (box / _dpr) / fs;
    final fw = FontWeight.values[(_weight ~/ 100) - 1];
    return TextPainter(
      text: TextSpan(
        text: _text,
        style: TextStyle(
          color: rnTextVariant == 3 || rnTextVariant == 9 ? null : _color,
          foreground: rnTextVariant == 3 || rnTextVariant == 9
              ? (Paint()
                  ..color = _color
                  ..isAntiAlias = rnTextVariant == 9)
              : null,
          fontVariations: rnTextVariant == 5
              ? [ui.FontVariation('wght', _weight.toDouble())]
              : null,
          fontSize: fs,
          fontWeight: fw,
          letterSpacing: _letterSpacing,
          fontFeatures: [
            if (_tabular) const ui.FontFeature.tabularFigures(),
            if (rnTextVariant == 4) ...[
              const ui.FontFeature.disable('kern'),
              const ui.FontFeature.disable('liga'),
              const ui.FontFeature.disable('calt'),
            ],
          ],
          // no Material theme: no underline, no inherited family
          decoration: TextDecoration.none,
          fontFamily: _family,
          fontFamilyFallback: _fallback,
          height: height,
          leadingDistribution: TextLeadingDistribution.even,
        ),
      ),
      textDirection: TextDirection.ltr,
      textAlign: _align ?? TextAlign.start,
      maxLines: _maxLines,
      ellipsis: _maxLines == null ? null : '…',
      textScaler: TextScaler.noScaling,
      textHeightBehavior: const TextHeightBehavior(),
      // a fixed line box, whatever fallback font a glyph comes from (RN's CustomLineHeightSpan does the same)
      strutStyle: height == null
          ? null
          : StrutStyle(
              fontSize: fs,
              fontWeight: fw,
              height: height,
              leadingDistribution: TextLeadingDistribution.even,
              forceStrutHeight: true,
            ),
    );
  }

  double _ceil(double v) => (v - 0.001).ceilToDouble();

  @override
  Size rnMeasure(double? w, double? h, double? availW) {
    final key = (w, availW);
    final hit = _measured[key];
    if (hit != null) return hit;
    final d = _dpr;
    final layoutW = w != null
        ? _ceil(w)
        : (availW != null ? availW.floorToDouble() : double.infinity);
    final m = _measurer ??= _build();
    m.layout(
      maxWidth: layoutW.isFinite ? math.max(layoutW, 0) / d : double.infinity,
    );
    final lines = math.max(1, m.computeLineMetrics().length);
    var longest = 0.0;
    for (final l in m.computeLineMetrics()) {
      longest = math.max(longest, l.width);
    }
    final g = _raster;
    final width =
        w ??
        (g != null
            ? g.image.width.toDouble()
            : math.min(_ceil(longest * d), layoutW));
    final box = _boxPx;
    final height = box != null ? (lines * box).toDouble() : _ceil(m.height * d);
    final r = Size(width, height);
    _measured[key] = r;
    return r;
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    final r = rnMeasure(
      null,
      null,
      constraints.hasBoundedWidth ? constraints.maxWidth * _dpr : null,
    );
    return constraints.constrain(Size(r.width / _dpr, r.height / _dpr));
  }

  @override
  void performLayout() {
    final c = constraints;
    final d = _dpr;
    if (c is RNConstraints) {
      size = Size(
        c.roundedWidth / d,
        (c.roundedHeight ?? rnMeasure(c.fracWidth, null, null).height) / d,
      );
    } else {
      final r = rnMeasure(
        null,
        null,
        c.hasBoundedWidth ? c.maxWidth * d : null,
      );
      size = c.constrain(
        Size(
          rnRound(r.width, ceil: true) / d,
          rnRound(r.height, ceil: true) / d,
        ),
      );
    }
    final p = _painter ??= _build();
    p.layout(minWidth: size.width, maxWidth: size.width);
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final p = _painter ??= (_build()
      ..layout(minWidth: size.width, maxWidth: size.width));
    final bl = _baselinePx;
    // Flutter puts the baseline of its forced line box where its font says; RN wants `baseline` px below the top
    final shift = bl == null
        ? 0.0
        : bl / _dpr -
              p.computeDistanceToActualBaseline(TextBaseline.alphabetic);
    final g = _raster;
    if (g != null && size.width * _dpr >= g.image.width - 0.5) {
      // Android's own drawing of the line: one image pixel per device pixel, at the text view's origin (a whole pixel)
      final canvas = context.canvas;
      canvas.save();
      canvas.translate(offset.dx, offset.dy);
      canvas.scale(1 / _dpr);
      canvas.drawImage(g.image, Offset.zero, Paint()..filterQuality = FilterQuality.none);
      canvas.restore();
      return;
    }
    var at = offset + Offset(0, shift.isFinite ? shift : 0);
    final v = rnTextVariant;
    if (v == 2 || v == 7 || v == 8) {
      final dx = (v == 8) ? at.dx : (at.dx * _dpr).roundToDouble() / _dpr;
      final dy = (v == 7) ? at.dy : (at.dy * _dpr).roundToDouble() / _dpr;
      at = Offset(dx, dy);
    }
    p.paint(context.canvas, at);
    if (v == 6) p.paint(context.canvas, at);
  }

  /// One accessibility element per text, framed like the RN Text view.
  @override
  void describeSemanticsConfiguration(SemanticsConfiguration config) {
    super.describeSemanticsConfiguration(config);
    config
      ..isSemanticBoundary = true
      ..label = _text
      ..textDirection = TextDirection.ltr;
  }
}

/// Tappable without feedback (RN Pressable has none unless styled). `label`: an accessible RN Pressable is exposed as
/// one element whose label joins its child texts with ", "; do the same.
Widget tap(
  Widget child, {
  VoidCallback? onTap,
  String? label,
  bool enabled = true,
}) {
  final g = GestureDetector(
    behavior: HitTestBehavior.opaque,
    onTap: enabled ? onTap : null,
    child: child,
  );
  if (label == null) return g;
  return Semantics(
    container: true,
    button: onTap != null && enabled,
    label: label,
    child: g,
  );
}
