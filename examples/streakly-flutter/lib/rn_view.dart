// React Native layout in Flutter: Yoga's float flexbox and its pixel-grid rounding.
//
// Why this exists. Yoga (RN's layout engine) keeps every size as a float (8 dp = 22.5 px at 2.8125 px per dp) and rounds
// only at the end, once per node and relative to its parent (`roundLayoutResultsToPixelGrid` in
// facebook/yoga `yoga/algorithm/PixelGrid.cpp`): the offset inside the parent is rounded half up (0.0001 tolerance); the
// size is `round(absoluteRight) - round(absoluteLeft)` from the UNROUNDED absolute edges; a text node (YGNodeTypeText,
// every `<Text>`) rounds its offset DOWN and its width UP when they are fractional. Flutter's Row/Column/Padding keep
// fractional dp and never round, so the same dp values land on different device pixels and every line of text moves by
// up to one pixel. `RNView` keeps Yoga's floats and does Yoga's rounding. Evidence: mappings/layout-rules.md.
//
// What it is. A flexbox container (`RNView`) for the subset React Native apps use: column or row, gap, padding, border,
// margin, flex grow, flexShrink, alignItems / alignSelf, justifyContent (start, center, end, space-between), flexWrap,
// absolute children (`RNItem(left:, top:, ...)`), min/max size and percent width. Children are `RNView`s, `RNText`s, a
// scroll area (`RNScroll`) or any widget wrapped in `RNBox` (a fixed-size leaf), and may be wrapped in proxy widgets
// (`Opacity`, `Semantics`, `GestureDetector`, `Transform`, `RNItem`): the container looks through them.
//
// Limits (documented, not hidden): no baseline alignment, no `aspectRatio`, no `flexBasis` other than 0 (for `flex`) and
// auto, no min/max on a flexing child, the shrink pass is a single proportional step (Yoga repeats it when a child hits
// its min or max), `position: absolute` is placed from the border box (as Yoga does) and needs `left` / `top`.
// ignore_for_file: prefer_initializing_formals
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

// ---------------------------------------------------------------------------------------------------------------------
// Pixel rounding (PixelGrid.cpp)
// ---------------------------------------------------------------------------------------------------------------------

const _tolerance = 0.0001;

bool _near(double a, double b) => (a - b).abs() < _tolerance;

/// `YGRoundValueToPixelGrid` for a value that is already in device pixels: half rounds up, [ceil] and [floor] are
/// Yoga's `forceCeil` / `forceFloor` (text nodes).
double rnRound(double px, {bool ceil = false, bool floor = false}) {
  final fraction = px % 1.0;
  var scaled = px;
  if (_near(fraction, 0)) {
    scaled -= fraction;
  } else if (_near(fraction, 1)) {
    scaled = scaled - fraction + 1;
  } else if (ceil) {
    scaled = scaled - fraction + 1;
  } else if (floor) {
    scaled = scaled - fraction;
  } else {
    scaled =
        scaled - fraction + (fraction > 0.5 || _near(fraction, 0.5) ? 1 : 0);
  }
  return scaled;
}

/// A node's offset inside its parent: text nodes round fractional offsets down.
double rnRoundOffset(double px, {required bool text}) =>
    rnRound(px, floor: text);

/// A node's size from its unrounded absolute edges (`absoluteNodeRight` and `absoluteNodeLeft`).
double rnRoundExtent(double absStart, double size, {required bool text}) {
  final fractional = !_near(size % 1.0, 0) && !_near(size % 1.0, 1);
  final end = rnRound(
    absStart + size,
    ceil: text && fractional,
    floor: text && !fractional,
  );
  return end - rnRound(absStart, floor: text);
}

// ---------------------------------------------------------------------------------------------------------------------
// Style
// ---------------------------------------------------------------------------------------------------------------------

enum RNAlign { stretch, start, center, end }

enum RNJustify { start, center, end, spaceBetween }

/// The style of one child, as RN puts it on the child itself (dp). Null means "not set".
@immutable
class RNStyle {
  const RNStyle({
    this.flex,
    this.shrink,
    this.margin,
    this.alignSelf,
    this.width,
    this.height,
    this.minWidth,
    this.minHeight,
    this.maxWidth,
    this.widthFraction,
    this.absolute,
    this.left,
    this.top,
    this.right,
    this.bottom,
    this.leftFraction,
  });

  /// RN `flex: n` (grow n, basis 0, no shrink).
  final double? flex;

  /// RN `flexShrink: 1`.
  final bool? shrink;
  final EdgeInsets? margin;
  final RNAlign? alignSelf;
  final double? width, height, minWidth, minHeight, maxWidth;

  /// RN `width: '50%'` (0 to 1) of the parent's inner width.
  final double? widthFraction;

  /// RN `position: 'absolute'` with `left` / `top` / `right` / `bottom` (dp from the parent's border box).
  final bool? absolute;
  final double? left, top, right, bottom;

  /// Added to `left`: a fraction (0 to 1) of the parent's inner width (a pill that slides over equal segments).
  final double? leftFraction;

  /// This style on top of [base]: every field set here wins.
  RNStyle over(RNStyle base) => RNStyle(
    flex: flex ?? base.flex,
    shrink: shrink ?? base.shrink,
    margin: margin ?? base.margin,
    alignSelf: alignSelf ?? base.alignSelf,
    width: width ?? base.width,
    height: height ?? base.height,
    minWidth: minWidth ?? base.minWidth,
    minHeight: minHeight ?? base.minHeight,
    maxWidth: maxWidth ?? base.maxWidth,
    widthFraction: widthFraction ?? base.widthFraction,
    absolute: absolute ?? base.absolute,
    left: left ?? base.left,
    top: top ?? base.top,
    right: right ?? base.right,
    bottom: bottom ?? base.bottom,
    leftFraction: leftFraction ?? base.leftFraction,
  );

  @override
  bool operator ==(Object other) =>
      other is RNStyle &&
      other.flex == flex &&
      other.shrink == shrink &&
      other.margin == margin &&
      other.alignSelf == alignSelf &&
      other.width == width &&
      other.height == height &&
      other.minWidth == minWidth &&
      other.minHeight == minHeight &&
      other.maxWidth == maxWidth &&
      other.widthFraction == widthFraction &&
      other.absolute == absolute &&
      other.left == left &&
      other.top == top &&
      other.right == right &&
      other.bottom == bottom &&
      other.leftFraction == leftFraction;

  @override
  int get hashCode => Object.hash(
    flex,
    shrink,
    margin,
    alignSelf,
    width,
    height,
    minWidth,
    minHeight,
    maxWidth,
    widthFraction,
    absolute,
    left,
    top,
    right,
    bottom,
    leftFraction,
  );
}

/// What a parent hands a child: the child's own float size and unrounded absolute origin (device px), and the rounded
/// size it has to take. It travels as the layout constraints so that Flutter relays the child when any of it changes.
/// The box constraints are loose (never tight) so that a child is not a relayout boundary: a text that grows must move
/// its parent.
class RNConstraints extends BoxConstraints {
  RNConstraints({
    required this.dpr,
    required this.fracWidth,
    required this.fracHeight,
    required this.absLeft,
    required this.absTop,
    required this.roundedWidth,
    required this.roundedHeight,
  }) : super(
         maxWidth: roundedWidth / dpr + 0.5,
         maxHeight: roundedHeight == null
             ? double.infinity
             : roundedHeight / dpr + 0.5,
       );

  final double dpr;

  /// The float size Yoga computed (px); [fracHeight] is null for a scroll area's content, which sizes itself.
  final double fracWidth;
  final double? fracHeight;

  /// Unrounded absolute position of the child's border box (px, from the root of the RN tree).
  final double absLeft, absTop;

  /// The size the child takes on the pixel grid (px).
  final double roundedWidth;
  final double? roundedHeight;

  @override
  bool operator ==(Object other) =>
      other is RNConstraints &&
      other.dpr == dpr &&
      other.fracWidth == fracWidth &&
      other.fracHeight == fracHeight &&
      other.absLeft == absLeft &&
      other.absTop == absTop &&
      other.roundedWidth == roundedWidth &&
      other.roundedHeight == roundedHeight;

  @override
  int get hashCode => Object.hash(
    dpr,
    fracWidth,
    fracHeight,
    absLeft,
    absTop,
    roundedWidth,
    roundedHeight,
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Nodes
// ---------------------------------------------------------------------------------------------------------------------

/// A render object that takes part in the RN layout of an [RNView].
mixin RNNode on RenderBox {
  RNStyle get rnStyle;

  /// RN `<Text>`: offsets round down, fractional widths round up.
  bool get rnIsText => false;

  /// The float size (device px) this node would get. [w] / [h] are exact sizes the parent assigns; [availW] is the width
  /// the node may use when it has none (text wraps there).
  Size rnMeasure(double? w, double? h, double? availW);
}

/// Sets style fields on whatever widget it wraps (a `Pressable`, an `Opacity`, a `Semantics`...): the parent [RNView]
/// looks through proxy render objects and merges every `RNItem` it passes.
class RNItem extends SingleChildRenderObjectWidget {
  const RNItem({
    super.key,
    super.child,
    this.flex,
    this.shrink,
    this.margin,
    this.alignSelf,
    this.width,
    this.height,
    this.minWidth,
    this.minHeight,
    this.maxWidth,
    this.widthFraction,
    this.absolute,
    this.left,
    this.top,
    this.right,
    this.bottom,
    this.leftFraction,
  });
  final double? flex;
  final bool? shrink;
  final EdgeInsets? margin;
  final RNAlign? alignSelf;
  final double? width, height, minWidth, minHeight, maxWidth, widthFraction;
  final bool? absolute;
  final double? left, top, right, bottom, leftFraction;

  RNStyle get _style => RNStyle(
    flex: flex,
    shrink: shrink,
    margin: margin,
    alignSelf: alignSelf,
    width: width,
    height: height,
    minWidth: minWidth,
    minHeight: minHeight,
    maxWidth: maxWidth,
    widthFraction: widthFraction,
    absolute: absolute,
    left: left,
    top: top,
    right: right,
    bottom: bottom,
    leftFraction: leftFraction,
  );

  @override
  RenderObject createRenderObject(BuildContext context) =>
      RenderRNStyle(_style);
  @override
  void updateRenderObject(BuildContext context, RenderRNStyle renderObject) =>
      renderObject.rnStyle = _style;
}

class RenderRNStyle extends RenderProxyBox {
  RenderRNStyle(this._style);
  RNStyle _style;
  RNStyle get rnStyle => _style;
  set rnStyle(RNStyle v) {
    if (v == _style) return;
    _style = v;
    markNeedsLayout();
  }
}

class _Res {
  _Res(this.box, this.node, this.style);
  final RenderBox box; // the direct child of the container (gets the offset)
  final RNNode? node; // the RN node below the proxies, if any
  final RNStyle style;
}

_Res _resolve(RenderBox child) {
  final wraps = <RNStyle>[];
  RenderBox cur = child;
  RNNode? node;
  while (true) {
    if (cur is RenderRNStyle) wraps.add(cur.rnStyle);
    if (cur is RNNode) {
      node = cur;
      break;
    }
    if (cur is RenderProxyBox && cur.child != null) {
      cur = cur.child!;
    } else {
      break;
    }
  }
  var style = node?.rnStyle ?? const RNStyle();
  for (final w in wraps.reversed) {
    style = w.over(style);
  }
  return _Res(child, node, style);
}

class RNParentData extends ContainerBoxParentData<RenderBox> {}

class _Kid {
  _Kid(this.res, double dpr) {
    final m = res.style.margin ?? EdgeInsets.zero;
    mL = m.left * dpr;
    mT = m.top * dpr;
    mR = m.right * dpr;
    mB = m.bottom * dpr;
  }
  final _Res res;
  double mL = 0, mT = 0, mR = 0, mB = 0;
  double w = 0, h = 0; // float size (px)
  double x = 0, y = 0; // float offset from the container's border box (px)
  double main = 0, basis = 0;
  double translateY = 0; // paint-only offset (px) added after rounding: a stacked list row's slot
  RNStyle get style => res.style;
}

class _Result {
  _Result(this.w, this.h, this.kids);
  final double w, h;
  final List<_Kid> kids;
}

// ---------------------------------------------------------------------------------------------------------------------
// RNView
// ---------------------------------------------------------------------------------------------------------------------

/// A React Native `<View>`: a flexbox container laid out like Yoga. Column by default, `alignItems: stretch` by default.
class RNView extends MultiChildRenderObjectWidget {
  const RNView({
    super.key,
    super.children,
    this.row = false,
    this.gap = 0,
    this.padding = EdgeInsets.zero,
    this.borderWidth = 0,
    this.align = RNAlign.stretch,
    this.justify = RNJustify.start,
    this.wrap = false,
    this.stack = false,
    this.decoration,
    this.width,
    this.height,
    this.minWidth,
    this.minHeight,
    this.maxWidth,
    this.widthFraction,
    this.flex,
    this.shrink,
    this.margin,
    this.alignSelf,
  });

  /// `flexDirection: 'row'`.
  final bool row;

  /// `gap` (dp), between children on the main axis and between wrapped lines.
  final double gap;
  final EdgeInsets padding;

  /// `borderWidth` (dp): takes layout space like padding. Paint the border with `decoration`.
  final double borderWidth;
  final RNAlign align;
  final RNJustify justify;
  final bool wrap;

  /// A list that stacks its rows at the running sum of their laid-out (rounded) heights plus [gap], each row laid out
  /// as an absolute child at `top: 0` and moved by a translation: how RN lists with measured rows (`onLayout` heights
  /// and `translateY`) position their cards. The rows keep Yoga's rounding of an absolute child at the list's top.
  final bool stack;
  final BoxDecoration? decoration;
  final double? width, height, minWidth, minHeight, maxWidth, widthFraction;
  final double? flex;
  final bool? shrink;
  final EdgeInsets? margin;
  final RNAlign? alignSelf;

  RNStyle get _style => RNStyle(
    flex: flex,
    shrink: shrink,
    margin: margin,
    alignSelf: alignSelf,
    width: width,
    height: height,
    minWidth: minWidth,
    minHeight: minHeight,
    maxWidth: maxWidth,
    widthFraction: widthFraction,
  );

  @override
  RenderRNView createRenderObject(BuildContext context) => RenderRNView(
    dpr: MediaQuery.devicePixelRatioOf(context),
    row: row,
    gap: gap,
    padding: padding + EdgeInsets.all(borderWidth),
    align: align,
    justify: justify,
    wrap: wrap,
    stack: stack,
    decoration: decoration,
    style: _style,
  );

  @override
  void updateRenderObject(BuildContext context, RenderRNView renderObject) {
    renderObject
      ..dpr = MediaQuery.devicePixelRatioOf(context)
      ..row = row
      ..gap = gap
      ..padding = padding + EdgeInsets.all(borderWidth)
      ..align = align
      ..justify = justify
      ..wrap = wrap
      ..stack = stack
      ..decoration = decoration
      ..rnStyle = _style;
  }
}

class RenderRNView extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, RNParentData>,
        RenderBoxContainerDefaultsMixin<RenderBox, RNParentData>,
        RNNode {
  RenderRNView({
    required double dpr,
    required bool row,
    required double gap,
    required EdgeInsets padding,
    required RNAlign align,
    required RNJustify justify,
    required bool wrap,
    required bool stack,
    required BoxDecoration? decoration,
    required RNStyle style,
  }) : _dpr = dpr,
       _row = row,
       _gap = gap,
       _padding = padding,
       _align = align,
       _justify = justify,
       _wrap = wrap,
       _stack = stack,
       _decoration = decoration,
       _style = style;

  double _dpr;
  bool _row, _wrap, _stack;
  double _gap;
  EdgeInsets _padding;
  RNAlign _align;
  RNJustify _justify;
  BoxDecoration? _decoration;
  RNStyle _style;
  BoxPainter? _painter;
  final _cache = <(double?, double?, double?, double), _Result>{};

  set dpr(double v) => _set(_dpr != v, () => _dpr = v);
  set row(bool v) => _set(_row != v, () => _row = v);
  set gap(double v) => _set(_gap != v, () => _gap = v);
  set padding(EdgeInsets v) => _set(_padding != v, () => _padding = v);
  set align(RNAlign v) => _set(_align != v, () => _align = v);
  set justify(RNJustify v) => _set(_justify != v, () => _justify = v);
  set wrap(bool v) => _set(_wrap != v, () => _wrap = v);
  set stack(bool v) => _set(_stack != v, () => _stack = v);
  set rnStyle(RNStyle v) => _set(_style != v, () => _style = v);
  set decoration(BoxDecoration? v) {
    if (v == _decoration) return;
    _decoration = v;
    _painter?.dispose();
    _painter = null;
    markNeedsPaint();
  }

  void _set(bool changed, void Function() apply) {
    if (!changed) return;
    apply();
    markNeedsLayout();
  }

  @override
  RNStyle get rnStyle => _style;

  @override
  void markNeedsLayout() {
    _cache.clear();
    super.markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! RNParentData) child.parentData = RNParentData();
  }

  @override
  void dispose() {
    _painter?.dispose();
    super.dispose();
  }

  // --- the algorithm -----------------------------------------------------------------------------------------------

  Size _measureKid(_Kid k, {double? w, double? h, double? availW}) {
    final node = k.res.node;
    if (node != null) return node.rnMeasure(w, h, availW);
    // a widget that is not part of the RN tree: its own size, in px
    final d = _dpr;
    final box = k.res.box;
    final size = box.getDryLayout(
      BoxConstraints(
        minWidth: w == null ? 0 : w / d,
        maxWidth: w != null
            ? w / d
            : (availW == null ? double.infinity : availW / d),
        minHeight: h == null ? 0 : h / d,
        maxHeight: h != null ? h / d : double.infinity,
      ),
    );
    return Size(size.width * d, size.height * d);
  }

  double? _clampW(double? v) {
    if (v == null) return null;
    var r = v;
    final s = _style;
    if (s.maxWidth != null) r = math.min(r, s.maxWidth! * _dpr);
    if (s.minWidth != null) r = math.max(r, s.minWidth! * _dpr);
    return r;
  }

  double? _clampH(double? v) {
    if (v == null) return null;
    return _style.minHeight == null ? v : math.max(v, _style.minHeight! * _dpr);
  }

  _Result _compute(
    double? aw,
    double? ah,
    double? availW, [
    double absTop = 0,
  ]) {
    final key = (aw, ah, availW, _stack ? absTop : 0.0);
    final hit = _cache[key];
    if (hit != null) return hit;
    final d = _dpr;
    final s = _style;
    final padL = _padding.left * d,
        padT = _padding.top * d,
        padR = _padding.right * d,
        padB = _padding.bottom * d;
    final fw = _clampW(aw ?? (s.width == null ? null : s.width! * d));
    final fh = _clampH(ah ?? (s.height == null ? null : s.height! * d));
    final innerW = fw == null ? null : math.max(0.0, fw - padL - padR);
    final innerH = fh == null ? null : math.max(0.0, fh - padT - padB);
    final availInnerW =
        innerW ?? (availW == null ? null : math.max(0.0, availW - padL - padR));
    final gapPx = _gap * d;

    final inflow = <_Kid>[];
    final absolute = <_Kid>[];
    for (var c = firstChild; c != null; c = childAfter(c)) {
      final k = _Kid(_resolve(c), d);
      (k.style.absolute == true ? absolute : inflow).add(k);
    }

    double ownW, ownH;
    if (_stack) {
      final r = _computeStack(inflow, innerW, gapPx, padL, padT, absTop);
      ownW = fw ?? r.$1 + padL + padR;
      ownH = fh ?? r.$2 + padT + padB;
    } else if (_wrap) {
      final r = _computeWrap(inflow, innerW, availInnerW, gapPx, padL, padT);
      ownW = fw ?? r.$1 + padL + padR;
      ownH = fh ?? r.$2 + padT + padB;
    } else {
      final r = _computeLine(
        inflow,
        innerW,
        innerH,
        availInnerW,
        gapPx,
        padL,
        padT,
      );
      ownW = fw ?? (_row ? r.$1 : r.$2) + padL + padR;
      ownH = fh ?? (_row ? r.$2 : r.$1) + padT + padB;
    }
    ownW = _clampW(ownW)!;
    ownH = _clampH(ownH)!;

    // absolute children: from the border box, as Yoga does
    for (final k in absolute) {
      final st = k.style;
      final aInnerW = math.max(0.0, ownW - padL - padR);
      var w = st.width != null
          ? st.width! * d
          : st.widthFraction != null
          ? aInnerW * st.widthFraction!
          : (st.left != null && st.right != null
                ? ownW - (st.left! + st.right!) * d
                : null);
      var h = st.height != null
          ? st.height! * d
          : (st.top != null && st.bottom != null
                ? ownH - (st.top! + st.bottom!) * d
                : null);
      final size = _measureKid(k, w: w, h: h, availW: w ?? aInnerW);
      w ??= size.width;
      h ??= size.height;
      k.w = w;
      k.h = h;
      k.x = st.left != null || st.leftFraction != null
          ? (st.left ?? 0) * d + aInnerW * (st.leftFraction ?? 0)
          : (st.right != null ? ownW - w - st.right! * d : padL);
      k.y = st.top != null
          ? st.top! * d
          : (st.bottom != null ? ownH - h - st.bottom! * d : padT);
    }

    final result = _Result(ownW, ownH, [...inflow, ...absolute]);
    _cache[key] = result;
    return result;
  }

  /// One line of children. Returns (content main size, content cross size) in px, without padding.
  (double, double) _computeLine(
    List<_Kid> kids,
    double? innerW,
    double? innerH,
    double? availInnerW,
    double gapPx,
    double padL,
    double padT,
  ) {
    final row = _row;
    final mainInner = row ? innerW : innerH;
    final crossInner = row ? innerH : innerW;
    final n = kids.length;
    final gaps = n > 1 ? gapPx * (n - 1) : 0.0;

    double? fixedMainOf(_Kid k) {
      final st = k.style;
      if (row) {
        if (st.width != null) return st.width! * _dpr;
        if (st.widthFraction != null && innerW != null)
          return innerW * st.widthFraction!;
        return null;
      }
      return st.height == null ? null : st.height! * _dpr;
    }

    double? fixedCrossOf(_Kid k) {
      final st = k.style;
      if (!row) {
        if (st.width != null) return st.width! * _dpr;
        if (st.widthFraction != null && innerW != null)
          return innerW * st.widthFraction!;
        return null;
      }
      return st.height == null ? null : st.height! * _dpr;
    }

    RNAlign alignOf(_Kid k) => k.style.alignSelf ?? _align;
    double crossMargins(_Kid k) => row ? k.mT + k.mB : k.mL + k.mR;
    double mainMargins(_Kid k) => row ? k.mL + k.mR : k.mT + k.mB;

    double? availOf(_Kid k) =>
        availInnerW == null ? null : math.max(0.0, availInnerW - k.mL - k.mR);

    // 1. flex basis of every child
    double? crossAssign(_Kid k) {
      final f = fixedCrossOf(k);
      if (f != null) return f;
      if (alignOf(k) == RNAlign.stretch && crossInner != null)
        return math.max(0.0, crossInner - crossMargins(k));
      return null;
    }

    for (final k in kids) {
      final fm = fixedMainOf(k);
      final flex = k.style.flex ?? 0;
      if (fm != null) {
        k.basis = fm;
      } else if (flex > 0 && mainInner != null) {
        k.basis = 0;
      } else {
        final ca = crossAssign(k);
        final availKid = row || ca == null ? availOf(k) : ca;
        final size = _measureKid(
          k,
          w: row ? null : ca,
          h: row ? ca : null,
          availW: availKid,
        );
        k.basis = row ? size.width : size.height;
      }
      k.main = k.basis;
    }

    // 2. grow / shrink
    if (mainInner != null) {
      var used = gaps;
      var grow = 0.0;
      var shrinkScaled = 0.0;
      for (final k in kids) {
        used += k.basis + mainMargins(k);
        final flex = k.style.flex ?? 0;
        if (flex > 0 && fixedMainOf(k) == null) grow += flex;
        if (k.style.shrink == true) shrinkScaled += k.basis;
      }
      final free = mainInner - used;
      if (free > 0 && grow > 0) {
        for (final k in kids) {
          final flex = k.style.flex ?? 0;
          if (flex > 0 && fixedMainOf(k) == null)
            k.main = k.basis + free * flex / grow;
        }
      } else if (free < 0 && shrinkScaled > 0) {
        for (final k in kids) {
          if (k.style.shrink == true)
            k.main = math.max(0.0, k.basis + free * k.basis / shrinkScaled);
        }
      }
    }

    // 3. final size of every child (main assigned), then the line's cross size
    double? crossOfLine = crossInner;
    for (final k in kids) {
      final ca = crossAssign(k);
      final availKid = row ? k.main : (ca ?? availOf(k));
      final size = _measureKid(
        k,
        w: row ? k.main : ca,
        h: row ? ca : k.main,
        availW: availKid,
      );
      k.w = size.width;
      k.h = size.height;
    }
    if (crossOfLine == null) {
      var m = 0.0;
      for (final k in kids) {
        m = math.max(m, (row ? k.h : k.w) + crossMargins(k));
      }
      crossOfLine = m;
      for (final k in kids) {
        if (alignOf(k) == RNAlign.stretch && fixedCrossOf(k) == null) {
          final ca = math.max(0.0, crossOfLine - crossMargins(k));
          final size = _measureKid(
            k,
            w: row ? k.main : ca,
            h: row ? ca : k.main,
            availW: row ? k.main : ca,
          );
          k.w = size.width;
          k.h = size.height;
        }
      }
    }

    // 4. positions
    var contentMain = gaps;
    for (final k in kids) {
      contentMain += (row ? k.w : k.h) + mainMargins(k);
    }
    final free = mainInner == null ? 0.0 : mainInner - contentMain;
    final lead = switch (_justify) {
      RNJustify.start || RNJustify.spaceBetween => 0.0,
      RNJustify.center => free / 2,
      RNJustify.end => free,
    };
    final step =
        gapPx +
        (_justify == RNJustify.spaceBetween && n > 1 && free > 0
            ? free / (n - 1)
            : 0.0);
    var pos = (row ? padL : padT) + lead;
    final crossPad = row ? padT : padL;
    for (final k in kids) {
      final mainSize = row ? k.w : k.h;
      final crossSize = row ? k.h : k.w;
      final mLeadMain = row ? k.mL : k.mT;
      final mLeadCross = row ? k.mT : k.mL;
      final crossFree = crossOfLine - crossMargins(k) - crossSize;
      final crossOff =
          crossPad +
          mLeadCross +
          switch (alignOf(k)) {
            RNAlign.stretch || RNAlign.start => 0.0,
            RNAlign.center => crossFree / 2,
            RNAlign.end => crossFree,
          };
      final mainOff = pos + mLeadMain;
      k.x = row ? mainOff : crossOff;
      k.y = row ? crossOff : mainOff;
      pos += mainSize + mainMargins(k) + step;
    }
    return (contentMain, crossOfLine);
  }

  /// Rows stacked at the running sum of their rounded heights (see [RNView.stack]). Returns (width, height) in px.
  (double, double) _computeStack(
    List<_Kid> kids,
    double? innerW,
    double gapPx,
    double padL,
    double padT,
    double absTop,
  ) {
    var run = 0.0;
    var maxW = 0.0;
    for (final k in kids) {
      final size = _measureKid(
        k,
        w: innerW == null ? null : innerW - k.mL - k.mR,
        availW: innerW,
      );
      k.w = size.width;
      k.h = size.height;
      k.x = padL + k.mL;
      k.y = padT + k.mT;
      k.translateY = run;
      run +=
          rnRoundExtent(absTop + k.y, k.h, text: false) + k.mT + k.mB + gapPx;
      maxW = math.max(maxW, k.w + k.mL + k.mR);
    }
    return (maxW, kids.isEmpty ? 0.0 : run - gapPx);
  }

  /// `flexWrap: 'wrap'` with items that keep their own size. Returns (content width, content height) in px.
  (double, double) _computeWrap(
    List<_Kid> kids,
    double? innerW,
    double? availInnerW,
    double gapPx,
    double padL,
    double padT,
  ) {
    for (final k in kids) {
      final fw = k.style.width, fh = k.style.height;
      final size = _measureKid(
        k,
        w: fw == null ? null : fw * _dpr,
        h: fh == null ? null : fh * _dpr,
        availW: availInnerW == null ? null : availInnerW - k.mL - k.mR,
      );
      k.w = size.width;
      k.h = size.height;
    }
    final lineMax = innerW ?? availInnerW;
    var x = 0.0, y = 0.0, lineH = 0.0, maxX = 0.0;
    var first = true;
    for (final k in kids) {
      final fullW = k.w + k.mL + k.mR, fullH = k.h + k.mT + k.mB;
      if (!first && lineMax != null && x + fullW > lineMax + _tolerance) {
        y += lineH + gapPx;
        x = 0;
        lineH = 0;
      }
      k.x = padL + x + k.mL;
      k.y = padT + y + k.mT;
      x += fullW + gapPx;
      lineH = math.max(lineH, fullH);
      maxX = math.max(maxX, x - gapPx);
      first = false;
    }
    return (maxX, kids.isEmpty ? 0.0 : y + lineH);
  }

  @override
  Size rnMeasure(double? w, double? h, double? availW) {
    final r = _compute(w, h, availW);
    return Size(r.w, r.h);
  }

  // --- layout / paint -----------------------------------------------------------------------------------------------

  @override
  double computeMinIntrinsicWidth(double height) =>
      _compute(null, null, null).w / _dpr;
  @override
  double computeMaxIntrinsicWidth(double height) =>
      _compute(null, null, null).w / _dpr;
  @override
  double computeMinIntrinsicHeight(double width) =>
      _compute(width * _dpr, null, null).h / _dpr;
  @override
  double computeMaxIntrinsicHeight(double width) =>
      _compute(width * _dpr, null, null).h / _dpr;

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    final r = _compute(
      constraints.hasTightWidth ? constraints.maxWidth * _dpr : null,
      constraints.hasTightHeight ? constraints.maxHeight * _dpr : null,
      constraints.hasBoundedWidth ? constraints.maxWidth * _dpr : null,
    );
    return constraints.constrain(
      Size(rnRound(r.w) / _dpr, rnRound(r.h) / _dpr),
    );
  }

  @override
  void performLayout() {
    final c = constraints;
    final d = _dpr;
    final double? aw, ah;
    final double absL, absT;
    final double? availW;
    if (c is RNConstraints) {
      aw = c.fracWidth;
      ah = c.fracHeight;
      absL = c.absLeft;
      absT = c.absTop;
      availW = c.fracWidth;
    } else {
      aw = c.hasTightWidth ? c.maxWidth * d : null;
      ah = c.hasTightHeight ? c.maxHeight * d : null;
      absL = 0;
      absT = 0;
      availW = c.hasBoundedWidth ? c.maxWidth * d : null;
    }
    final r = _compute(aw, ah, availW, absT);
    if (c is RNConstraints) {
      size = Size(
        c.roundedWidth / d,
        (c.roundedHeight ?? rnRoundExtent(absT, r.h, text: false)) / d,
      );
    } else {
      size = c.constrain(
        Size(
          rnRoundExtent(absL, r.w, text: false) / d,
          rnRoundExtent(absT, r.h, text: false) / d,
        ),
      );
    }
    for (final k in r.kids) {
      final text = k.res.node?.rnIsText ?? false;
      final left = absL + k.x, top = absT + k.y;
      final rw = rnRoundExtent(left, k.w, text: text);
      final rh = rnRoundExtent(top, k.h, text: text);
      final box = k.res.box;
      box.layout(
        RNConstraints(
          dpr: d,
          fracWidth: k.w,
          fracHeight: k.h,
          absLeft: left,
          absTop: top,
          roundedWidth: rw,
          roundedHeight: rh,
        ),
        parentUsesSize: true,
      );
      (box.parentData! as RNParentData).offset = Offset(
        rnRoundOffset(k.x, text: text) / d,
        (rnRoundOffset(k.y, text: text) + k.translateY) / d,
      );
    }
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final deco = _decoration;
    if (deco != null) {
      _painter ??= deco.createBoxPainter(markNeedsPaint);
      _painter!.paint(context.canvas, offset, ImageConfiguration(size: size));
    }
    defaultPaint(context, offset);
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      defaultHitTestChildren(result, position: position);
}

// ---------------------------------------------------------------------------------------------------------------------
// RNBox: a fixed-size leaf for any widget
// ---------------------------------------------------------------------------------------------------------------------

/// Puts any widget into the RN layout as a leaf of the given size (dp): a custom painter, an icon, a text field. The
/// child gets the pixel-rounded size as tight constraints.
class RNBox extends SingleChildRenderObjectWidget {
  const RNBox({
    super.key,
    super.child,
    required this.width,
    required this.height,
    this.flex,
    this.margin,
    this.alignSelf,
  });
  final double width, height;
  final double? flex;
  final EdgeInsets? margin;
  final RNAlign? alignSelf;

  RNStyle get _style => RNStyle(
    width: width,
    height: height,
    flex: flex,
    margin: margin,
    alignSelf: alignSelf,
  );

  @override
  RenderObject createRenderObject(BuildContext context) =>
      RenderRNBox(MediaQuery.devicePixelRatioOf(context), _style);
  @override
  void updateRenderObject(BuildContext context, RenderRNBox renderObject) =>
      renderObject
        ..dpr = MediaQuery.devicePixelRatioOf(context)
        ..rnStyle = _style;
}

class RenderRNBox extends RenderProxyBox with RNNode {
  RenderRNBox(this._dpr, this._style);
  double _dpr;
  RNStyle _style;
  set dpr(double v) {
    if (v == _dpr) return;
    _dpr = v;
    markNeedsLayout();
  }

  @override
  RNStyle get rnStyle => _style;
  set rnStyle(RNStyle v) {
    if (v == _style) return;
    _style = v;
    markNeedsLayout();
  }

  @override
  Size rnMeasure(double? w, double? h, double? availW) =>
      Size(w ?? _style.width! * _dpr, h ?? _style.height! * _dpr);

  @override
  void performLayout() {
    final c = constraints;
    final d = _dpr;
    final s = c is RNConstraints
        ? Size(c.roundedWidth / d, (c.roundedHeight ?? _style.height! * d) / d)
        : c.constrain(
            Size(
              rnRound(_style.width! * d) / d,
              rnRound(_style.height! * d) / d,
            ),
          );
    size = s;
    child?.layout(BoxConstraints.tight(s));
  }

  @override
  bool get sizedByParent => false;
}

// ---------------------------------------------------------------------------------------------------------------------
// RNScroll: a vertical ScrollView whose content is an RN tree
// ---------------------------------------------------------------------------------------------------------------------

/// A React Native `ScrollView`: a viewport that takes the size its parent assigns (give it `flex: 1`) and scrolls an
/// [RNView] taller than itself. The content is laid out from the viewport's own float origin, so the pixel rounding is
/// the one RN has. Scroll offsets are whole device pixels.
class RNScroll extends StatelessWidget {
  const RNScroll({
    super.key,
    required this.child,
    this.flex = 1,
    this.controller,
  });
  final Widget child;
  final double? flex;
  final ScrollController? controller;

  @override
  Widget build(BuildContext context) => RNItem(
    flex: flex,
    child: Scrollable(
      controller: controller,
      physics: const ClampingScrollPhysics(),
      viewportBuilder: (context, offset) => _RNViewport(
        offset: offset,
        dpr: MediaQuery.devicePixelRatioOf(context),
        child: child,
      ),
    ),
  );
}

class _RNViewport extends SingleChildRenderObjectWidget {
  const _RNViewport({required this.offset, required this.dpr, super.child});
  final ViewportOffset offset;
  final double dpr;
  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderRNViewport(offset, dpr);
  @override
  void updateRenderObject(
    BuildContext context,
    _RenderRNViewport renderObject,
  ) => renderObject
    ..offset = offset
    ..dpr = dpr;
}

class _RenderRNViewport extends RenderBox
    with RenderObjectWithChildMixin<RenderBox>, RNNode {
  _RenderRNViewport(this._offset, this._dpr);
  ViewportOffset _offset;
  double _dpr;

  set offset(ViewportOffset v) {
    if (v == _offset) return;
    if (attached) _offset.removeListener(markNeedsPaint);
    _offset = v;
    if (attached) _offset.addListener(markNeedsPaint);
    markNeedsLayout();
  }

  set dpr(double v) {
    if (v == _dpr) return;
    _dpr = v;
    markNeedsLayout();
  }

  @override
  RNStyle get rnStyle => const RNStyle();

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _offset.addListener(markNeedsPaint);
  }

  @override
  void detach() {
    _offset.removeListener(markNeedsPaint);
    super.detach();
  }

  @override
  Size rnMeasure(double? w, double? h, double? availW) =>
      Size(w ?? availW ?? 0, h ?? 0);

  double get _scrollDp => (_offset.pixels * _dpr).round() / _dpr;

  @override
  void performLayout() {
    final c = constraints;
    final d = _dpr;
    final double fw, absL, absT;
    if (c is RNConstraints) {
      size = Size(c.roundedWidth / d, (c.roundedHeight ?? 0) / d);
      fw = c.fracWidth;
      absL = c.absLeft;
      absT = c.absTop;
    } else {
      size = c.biggest.isFinite ? c.biggest : c.constrain(Size.zero);
      fw = size.width * d;
      absL = 0;
      absT = 0;
    }
    final ch = child;
    if (ch != null) {
      ch.layout(
        RNConstraints(
          dpr: d,
          fracWidth: fw,
          fracHeight: null,
          absLeft: absL,
          absTop: absT,
          roundedWidth: rnRoundExtent(absL, fw, text: false),
          roundedHeight: null,
        ),
        parentUsesSize: true,
      );
      (ch.parentData! as BoxParentData).offset = Offset.zero;
      _offset.applyViewportDimension(size.height);
      _offset.applyContentDimensions(
        0,
        math.max(0.0, ch.size.height - size.height),
      );
    }
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final ch = child;
    if (ch == null) return;
    context.pushClipRect(needsCompositing, offset, Offset.zero & size, (
      context,
      offset,
    ) {
      context.paintChild(ch, offset - Offset(0, _scrollDp));
    });
  }

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) {
    transform.translateByDouble(0.0, -_scrollDp, 0.0, 1.0);
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    final ch = child;
    if (ch == null) return false;
    return result.addWithPaintOffset(
      offset: Offset(0, -_scrollDp),
      position: position,
      hitTest: (result, transformed) =>
          ch.hitTest(result, position: transformed),
    );
  }

  @override
  Rect? describeApproximatePaintClip(RenderObject child) => Offset.zero & size;

  @override
  Rect? describeSemanticsClip(RenderObject? child) => Offset.zero & size;
}

/// One device pixel in dp: React Native's `StyleSheet.hairlineWidth` on this screen.
double rnHairline(BuildContext context) =>
    1 / MediaQuery.devicePixelRatioOf(context);

/// The top system-bar inset in dp, as `useSafeAreaInsets().top` (a padding of the page, not an offset).
double rnTopInset(BuildContext context) =>
    MediaQuery.viewPaddingOf(context).top;
