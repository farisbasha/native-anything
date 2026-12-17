// RN `<Text>` in Flutter, as a leaf of an `RNView` (rn_view.dart). Needs MainActivity.kt's `textBox` channel.
//
// What RN does (react-native 0.88, `ReactAndroid/.../views/text/`): the font size is rounded UP to a whole pixel
// (`ReactBaseTextShadowNode`: ceil(toPixelFromSP)); the line box is the one of an `android.text.StaticLayout` with
// `includePad`, fallback line spacing and `CustomLineHeightSpan` (`textBox` returns its height and baseline in px); the
// measured width is `ceil(layout width)` (`TextLayoutManager.createLayout`); Yoga then rounds the text node's offset
// down and its size up (`PixelGrid.cpp`, see rn_view.dart).
//
// On iOS (react-native `RCTTextLayoutManager`) the font size is NOT rounded, the box is TextKit's (`NSLayoutManager` with
// `usesFontLeading = NO`, min = max line height, baseline lifted by (lineHeight - font.lineHeight) / 2) and the same two
// channels are answered by ios/RwaChannels.swift: `textBox` (height and baseline in px) and `renderText` (TextKit's drawing).
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'rn_view.dart';

/// React Native 0.88 adds this many pt to a measured text block before rounding it up (iOS). 0 for React Native older than 0.88.0.
const double kRnTextEpsilonPt = 0.001;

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

  static String _rasterKey(String text, int sizePx, int weight, int lineHeightPx, double letterSpacingPx, bool tnum, int color, double widthPx, String align) =>
      '$sizePx|$weight|$lineHeightPx|$letterSpacingPx|$tnum|$color|$widthPx|$align|$text';

  /// The line as the platform draws it (`renderText` in MainActivity.kt / RwaChannels.swift), or null until the platform has
  /// answered (or when there is no platform: tests). With [widthPx] and [align] ('center' or 'right') the line sits in a box
  /// that wide, placed by the platform's own alignment (a text view wider than its text).
  static _Raster? raster(
    String text,
    int sizePx,
    int weight,
    int lineHeightPx,
    double letterSpacingPx,
    bool tnum,
    int color, {
    double widthPx = 0,
    String align = '',
    bool fetch = true,
  }) {
    final k = _rasterKey(text, sizePx, weight, lineHeightPx, letterSpacingPx, tnum, color, widthPx, align);
    if (_rasters.containsKey(k)) return _rasters[k];
    if (!fetch) return null;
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
          'widthPx': widthPx,
          'align': align,
        });
        if (png == null) return;
        final codec = await ui.instantiateImageCodec(png);
        final frame = await codec.getNextFrame();
        _rasters[k] = _Raster(frame.image);
        version.value++;
      } on MissingPluginException {
        // no platform (tests): Flutter draws the text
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
      // no platform (tests): keep Flutter's natural box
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
    this.nativeRaster,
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

  /// Draw the line with the platform's own text renderer (a bitmap from the `renderText` channel: Android's StaticLayout,
  /// iOS's TextKit) instead of Flutter's. Default: on Android for strings with emoji or symbols, whose fallback fonts the two
  /// stacks resolve and rasterise differently; on iOS for every string that fits on one line, because Flutter's text lacks
  /// the system font's size-dependent tracking and CoreText's rasterisation (the SwiftUI pack draws through TextKit too).
  /// Painting only: the box, the semantics label and the wrapping of longer text stay Flutter's.
  final bool? nativeRaster;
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
    // Android rounds the pixel size up (ReactBaseTextShadowNode); iOS keeps the point size (3x: whole pixels for whole points)
    final scaled = MediaQuery.textScalerOf(context).scale(size) * dpr;
    final sizePx = defaultTargetPlatform == TargetPlatform.iOS ? scaled.round() : scaled.ceil();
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
      useRaster: nativeRaster ?? (symbols || defaultTargetPlatform == TargetPlatform.iOS),
      lineHeightPx: lineHeightPx,
      rev: RNMetrics.version.value,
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
    required this.useRaster,
    required this.lineHeightPx,
    required this.rev,
    required this.style,
  });
  final bool useRaster;
  final int lineHeightPx, rev;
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
  bool _useRaster = false;
  int _lineHeightPx = 0, _rev = 0;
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
        _useRaster != w.useRaster ||
        _lineHeightPx != w.lineHeightPx ||
        !listEquals(_fallback, w.fontFamilyFallback);
    final paintChanged = _color != w.color || _baselinePx != w.baselinePx || _rev != w.rev;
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
    _useRaster = w.useRaster;
    _lineHeightPx = w.lineHeightPx;
    _rev = w.rev;
    _style = w.style;
    // the platform's drawing of the line (natural width); asked once per style and string, null until it has answered
    final raster = !_useRaster
        ? null
        : RNMetrics.raster(_text, _sizePx, _weight, _lineHeightPx, _letterSpacing * _dpr, _tabular, _color.toARGB32());
    final rasterChanged = _raster != raster;
    _raster = raster;
    if (layoutChanged || paintChanged || rasterChanged) _dropPainters();
    if (layoutChanged || rasterChanged || styleChanged) {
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
          color: _color,
          fontSize: fs,
          fontWeight: fw,
          letterSpacing: _letterSpacing,
          fontFeatures: _tabular
              ? const [ui.FontFeature.tabularFigures()]
              : null,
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
              // the text's family: null on a device (the system font, as the text), debugFontFamily in tests
              fontFamily: _family,
              fontSize: fs,
              fontWeight: fw,
              height: height,
              leadingDistribution: TextLeadingDistribution.even,
              forceStrutHeight: true,
            ),
    );
  }

  /// iOS, React Native 0.88+: a measured block is rounded as ceil((pt + 0.001) * scale), width and height alike (set
  /// [kRnTextEpsilonPt] to 0 for an original on React Native older than 0.88.0). Android keeps its plain rounding.
  double _ceil(double v) => defaultTargetPlatform == TargetPlatform.iOS
      ? (v + kRnTextEpsilonPt * _dpr).ceilToDouble()
      : (v - 0.001).ceilToDouble();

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
    final g = _raster;
    // a raster is one line as the platform lays it out: when it fits, Flutter's own wrapping does not count
    final fits = g != null && g.image.width <= layoutW + 0.5;
    final lines = fits ? 1 : math.max(1, m.computeLineMetrics().length);
    var longest = 0.0;
    for (final l in m.computeLineMetrics()) {
      longest = math.max(longest, l.width);
    }
    final width =
        w ??
        (fits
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
    // a box wider than the text with `center` / `right` alignment: ask for the line placed by the platform (paint uses it)
    if (_useRaster && _alignName != '') _alignedRaster(fetch: true);
  }

  /// 'center' / 'right' when the platform has to place a line inside a box wider than its text, else ''.
  String get _alignName => switch (_align) {
    TextAlign.center => 'center',
    TextAlign.right || TextAlign.end => 'right',
    _ => '',
  };

  _Raster? _alignedRaster({required bool fetch}) => RNMetrics.raster(
    _text,
    _sizePx,
    _weight,
    _lineHeightPx,
    _letterSpacing * _dpr,
    _tabular,
    _color.toARGB32(),
    widthPx: (size.width * _dpr).roundToDouble(),
    align: _alignName,
    fetch: fetch,
  );

  /// The platform's drawing that fits this box, or null (Flutter draws the text: wrapped text, no answer yet).
  _Raster? _rasterForPaint() {
    final g = _raster;
    if (g == null || size.width * _dpr < g.image.width - 0.5) return null;
    if (_alignName == '' || size.width * _dpr <= g.image.width + 0.5) return g;
    return _alignedRaster(fetch: false);
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final p = _painter ??= (_build()
      ..layout(minWidth: size.width, maxWidth: size.width));
    final bl = _baselinePx;
    // Flutter puts the baseline of its forced line box where its font says; RN wants `baseline` px below the top.
    // SkParagraph draws the glyphs on the line's baseline rounded to a whole logical pixel (`SkScalarFloorToScalar(baseline
    // + 0.5)` in skparagraph TextLine.cpp) and computeDistanceToActualBaseline reports it unrounded: shift by the rounded
    // value, or the text lands up to half a dp (1.3 px at 2.625 px/dp) off RN's baseline.
    final shift = bl == null
        ? 0.0
        : bl / _dpr -
              (p.computeDistanceToActualBaseline(TextBaseline.alphabetic) + 0.5)
                  .floorToDouble();
    final g = _rasterForPaint();
    if (g != null) {
      // the platform's own drawing of the line: one image pixel per device pixel, at the text view's origin (a whole pixel)
      final canvas = context.canvas;
      canvas.save();
      canvas.translate(offset.dx, offset.dy);
      canvas.scale(1 / _dpr);
      canvas.drawImage(g.image, Offset.zero, Paint()..filterQuality = FilterQuality.none);
      canvas.restore();
      return;
    }
    p.paint(context.canvas, offset + Offset(0, shift.isFinite ? shift : 0));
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
